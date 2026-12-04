import {
  isCompositeSource,
  type PlayableItem,
} from '@org/audio-library-models';

import { getActiveCompositeEngine } from '../../../composite/playback/active-composite';
import { loadCompositeEngine } from '../../../composite/playback/composite-engine-loader';
import { loadCompositeItemIntoPlayer } from '../../../composite/playback/load-composite-item';

import { type LoadPlayableItemIntoPlayer } from '../saved-track-duration-resolution';
import {
  createSavedTrackPlaybackPreconditionIssue,
  createSavedTrackPlaybackRequest,
  createSavedTrackPlaybackRuntimeIssue,
} from '../saved-track-playback-view-model';
import { canPlayStoredCopies } from '../../../offline/stored-playback-support';
import { getPlaybackShapingSession } from '../../shaping';
import { getPitchPreservingTrackOptions } from '../../shaping/pitch-preserving-track-options';
import {
  getSavedTrackPlayer,
  getSavedTrackPlayerModule,
} from '../saved-track-player-interop';
import { trySwapSavedTrackPlayerWebSourceInPlace } from '../saved-track-player-web-load';
import { ensureSavedTrackPlayerReady } from '../saved-track-player-runtime';
import { getTrackGain } from '../../track-gain';
import { isSavedTrackDownloadAbortError } from '../saved-track-web-download';
import {
  type SavedTrackPlaybackControllerOptions,
  trackPlayerState,
} from './shared';

/** Where the player actually is, read from it rather than from hook state. */
export type LivePlaybackSnapshot = {
  isPlaying: boolean;
  positionSeconds: number;
};

export type SavedTrackPlaybackRuntimeCore = {
  canLoadPlayableItem: (playableItem: PlayableItem) => boolean;
  isLoadInFlight: () => boolean;
  loadPlayableItem: (playableItem: PlayableItem) => Promise<boolean>;
  loadPlayableItemIntoPlayer: LoadPlayableItemIntoPlayer;
  pausePlayableItem: (playableItem: PlayableItem) => Promise<boolean>;
  readLivePlaybackSnapshot: () => Promise<LivePlaybackSnapshot | null>;
  resumePlayableItem: (playableItem: PlayableItem) => Promise<void>;
  /** Runs `task` as a load: progress is hidden until it settles (8.35). */
  runAsLoad: <Result>(task: () => Promise<Result>) => Promise<Result>;
  /**
   * Starts the next queue item on the element that is already playing, with no
   * reset or download first (see `trySwapSavedTrackPlayerWebSourceInPlace`).
   * Only while the page is hidden, where a slower advance can be suspended;
   * false means "use `loadPlayableItem`".
   */
  tryAdvanceInPlace: (playableItem: PlayableItem) => boolean;
  seekActivePlayableItemTo: (
    playableItem: PlayableItem,
    positionSeconds: number,
  ) => Promise<void>;
};

export const createSavedTrackPlaybackRuntimeCore = (
  options: SavedTrackPlaybackControllerOptions,
): SavedTrackPlaybackRuntimeCore => {
  let loadsInFlight = 0;

  const runAsLoad = async <Result>(task: () => Promise<Result>) => {
    const epoch = options.progressGate.begin();

    loadsInFlight += 1;

    try {
      return await task();
    } finally {
      loadsInFlight -= 1;
      options.progressGate.settle(epoch);
    }
  };

  /**
   * The player's own position and state, or null while a load owns it (its
   * numbers then describe the file being replaced, not the one being loaded).
   */
  const readLivePlaybackSnapshot =
    async (): Promise<LivePlaybackSnapshot | null> => {
      if (loadsInFlight > 0) {
        return null;
      }

      try {
        const trackPlayer = getSavedTrackPlayer();
        const [progress, playback] = await Promise.all([
          trackPlayer.getProgress(),
          trackPlayer.getPlaybackState(),
        ]);

        return {
          isPlaying:
            playback.state === trackPlayerState.Playing ||
            playback.state === trackPlayerState.Buffering ||
            playback.state === trackPlayerState.Loading,
          positionSeconds: progress.position,
        };
      } catch {
        return null;
      }
    };

  const loadPlayableItemIntoPlayer: LoadPlayableItemIntoPlayer = (
    playableItem,
    accessToken,
    loadOptions,
  ) => {
    return runAsLoad(() =>
      loadIntoPlayer(playableItem, accessToken, loadOptions),
    );
  };

  // The player resets between items and may drop the rate, so the session's
  // shaping is applied after every load. A shaping failure (for example the
  // web pitch processor not loading) must not stop the item from playing.
  // An adjusted track or loop plays with its own transform for that item only.
  const applyAmbientShaping = async (
    itemTransform?: PlayableItem['transform'],
  ) => {
    try {
      await getPlaybackShapingSession().applyForLoadedItem(itemTransform);
    } catch (error) {
      console.warn('Playback shaping could not be applied.', error);
    }
  };

  const loadIntoPlayer: LoadPlayableItemIntoPlayer = async (
    playableItem,
    accessToken,
    loadOptions,
  ) => {
    // A composite has no Drive file or media element: it loads through its own
    // engine (task 3.5), after the player is reset to release the last track.
    if (isCompositeSource(playableItem.source)) {
      if (loadOptions?.syncActivePlayableItem !== false) {
        options.setActivePlayableItem(playableItem);
      }

      await ensureSavedTrackPlayerReady();

      return loadCompositeItemIntoPlayer({
        item: playableItem,
        player: getSavedTrackPlayer(),
        loadEngine: (item) => loadCompositeEngine(item, { accessToken }),
        volume: options.volumeLevelRef.current * getTrackGain(),
        initialPositionSeconds:
          loadOptions?.initialPositionSeconds ??
          playableItem.range.startMs / 1000,
        shouldPlay: loadOptions?.shouldPlay ?? true,
        applyShaping: () => applyAmbientShaping(),
      });
    }

    const playbackRequest = createSavedTrackPlaybackRequest({
      accessToken,
      playableItem,
    });
    const initialPositionSeconds =
      loadOptions?.initialPositionSeconds ??
      playbackRequest.playableItem.range.startMs / 1000;

    // The item becomes active before anything is awaited (player setup, the
    // web download), so the mini-player and its row show `Loading` in the
    // same frame as the tap (8.33).
    if (loadOptions?.syncActivePlayableItem !== false) {
      options.setActivePlayableItem(playbackRequest.playableItem);
    }

    await ensureSavedTrackPlayerReady();
    const trackPlayer = getSavedTrackPlayer();

    await trackPlayer.reset();
    await trackPlayer.add({
      ...playbackRequest.track,
      ...getPitchPreservingTrackOptions(
        getSavedTrackPlayerModule().PitchAlgorithm,
      ),
    });
    await trackPlayer.setVolume(
      options.volumeLevelRef.current * getTrackGain(),
    );
    await applyAmbientShaping(playbackRequest.playableItem.transform);

    if (initialPositionSeconds > 0) {
      await trackPlayer.seekTo(initialPositionSeconds);
    }

    if (loadOptions?.shouldPlay ?? true) {
      await trackPlayer.play();
    }

    return playbackRequest.playableItem;
  };

  const isPageHidden = () => {
    const pageScope = globalThis as unknown as {
      document?: { visibilityState?: string };
    };

    return pageScope.document?.visibilityState === 'hidden';
  };

  const tryAdvanceInPlace = (playableItem: PlayableItem) => {
    if (
      !isPageHidden() ||
      isCompositeSource(playableItem.source) ||
      getActiveCompositeEngine()
    ) {
      return false;
    }

    const { playableItem: requestedItem, track } =
      createSavedTrackPlaybackRequest({
        accessToken: options.authState.accessToken ?? null,
        playableItem,
      });

    if (
      track.storedOnly ||
      !trySwapSavedTrackPlayerWebSourceInPlace({
        sourceVersion: track.sourceVersion,
        url: track.url,
      })
    ) {
      return false;
    }

    options.setActivePlayableItem(requestedItem);

    // Audio is already playing; volume, shaping and a loop's start follow.
    void runAsLoad(async () => {
      const trackPlayer = getSavedTrackPlayer();
      const startSeconds = requestedItem.range.startMs / 1000;

      await trackPlayer.setVolume(
        options.volumeLevelRef.current * getTrackGain(),
      );
      await applyAmbientShaping(requestedItem.transform);

      if (startSeconds > 0) {
        await trackPlayer.seekTo(startSeconds);
      }
    }).catch((error: unknown) => {
      console.warn('Playback settings could not be applied.', error);
    });

    return true;
  };

  const seekActivePlayableItemTo = async (
    playableItem: PlayableItem,
    positionSeconds: number,
  ) => {
    await ensureSavedTrackPlayerReady();
    await getSavedTrackPlayer().seekTo(positionSeconds);

    if (
      options.playbackState === trackPlayerState.Ended ||
      options.activePlaylistSessionRef.current?.hasCompleted
    ) {
      options.setActivePlaylistSession((currentSession) => {
        return currentSession
          ? {
              ...currentSession,
              hasCompleted: false,
            }
          : currentSession;
      });
    }
  };

  /** Reports an auth or availability issue that would stop a load starting. */
  const canLoadPlayableItem = (playableItem: PlayableItem) => {
    const blockingIssue = createSavedTrackPlaybackPreconditionIssue(
      options.authState,
      playableItem,
    );

    if (blockingIssue) {
      options.setIssue(blockingIssue);
      return false;
    }

    return canPlayStoredCopies || Boolean(options.authState.accessToken);
  };

  /**
   * Resolves `false` when the load could not start or was superseded by a
   * newer one (its web download was aborted); callers leave state alone then.
   */
  const loadPlayableItem = async (playableItem: PlayableItem) => {
    if (!canLoadPlayableItem(playableItem)) {
      return false;
    }

    const accessToken = options.authState.accessToken ?? null;

    try {
      await loadPlayableItemIntoPlayer(playableItem, accessToken);
    } catch (error) {
      if (isSavedTrackDownloadAbortError(error)) {
        return false;
      }

      throw error;
    }

    return true;
  };

  const pausePlayableItem = async (playableItem: PlayableItem) => {
    try {
      await getSavedTrackPlayer().pause();
      return true;
    } catch (error) {
      options.setIssue(
        createSavedTrackPlaybackRuntimeIssue(playableItem, error),
      );
      return false;
    }
  };

  const resumePlayableItem = async (playableItem: PlayableItem) => {
    options.setIssue(null);
    options.setIsPreparing(true);

    try {
      await ensureSavedTrackPlayerReady();

      if (
        options.playbackState === trackPlayerState.Ended ||
        options.activePlaylistSessionRef.current?.hasCompleted
      ) {
        await seekActivePlayableItemTo(
          playableItem,
          playableItem.range.startMs / 1000,
        );
      }

      await getSavedTrackPlayer().play();
    } catch (error) {
      options.setIssue(
        createSavedTrackPlaybackRuntimeIssue(playableItem, error),
      );
    } finally {
      options.setIsPreparing(false);
    }
  };

  return {
    canLoadPlayableItem,
    isLoadInFlight: () => loadsInFlight > 0,
    loadPlayableItem,
    loadPlayableItemIntoPlayer,
    pausePlayableItem,
    readLivePlaybackSnapshot,
    resumePlayableItem,
    runAsLoad,
    seekActivePlayableItemTo,
    tryAdvanceInPlace,
  };
};
