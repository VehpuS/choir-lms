import { debugLogId } from '../../../../components/debug-log/debug-log-core';
import {
  hasDriveFile,
  isCompositeSource,
  isYouTubeSource,
  type PlayableItem,
} from '@org/audio-library-models';

import { getActiveCompositeEngine } from '../../../composite/playback/active-composite';
import { loadCompositeEngine } from '../../../composite/playback/composite-engine-loader';
import {
  loadCompositeItemIntoPlayer,
  supersedeEngineLoads,
} from '../../../composite/playback/load-composite-item';
import { loadYouTubeEngine } from '../../../youtube/player/load-youtube-engine';
import { logDebug } from '../../../../components/debug-log/debug-log-instance';
import { createControllerListeningHandover } from './listening-handover';
import { setAppListeningHandover } from '../../listening-engine/handover';
import { getListeningFallbackStore } from '../../listening-engine/listening-fallback-state';
import { getListeningRuleState } from '../../listening-engine/listening-rule-state';
import { loadItemOnListeningEngine } from '../../listening-engine/load-listening-item';
import { getListeningTrackLoads } from '../../listening-engine/listening-track-loads';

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
import type { SavedTrackProgress } from '../saved-track-progress-gate';
import { isSavedTrackDownloadAbortError } from '../saved-track-web-download';
import { cancelActiveLeadIn } from '../../../intro/lead-in/active-lead-in';
import {
  readyBackgroundLeadIn,
  startBackgroundLeadIn,
} from './background-lead-in-advance';
import { createRestartFromBeginning } from './restart-from-beginning';
import { isResumeAStart } from './resume-start';
import { disarmStartFromBeginning } from './start-from-beginning-arm';
import { isPageHidden } from '../page-visibility';
import {
  type LoadPlayableItem,
  pauseStoppingLeadIn,
  skipLeadInIfActive,
  startLoadedItem,
} from './loaded-item-start';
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
  loadPlayableItem: LoadPlayableItem;
  loadPlayableItemIntoPlayer: LoadPlayableItemIntoPlayer;
  pausePlayableItem: (playableItem: PlayableItem) => Promise<boolean>;
  readLivePlaybackSnapshot: () => Promise<LivePlaybackSnapshot | null>;
  resumePlayableItem: (playableItem: PlayableItem) => Promise<void>;
  /** Runs `task` as a load: progress is hidden until it settles (8.35). */
  runAsLoad: <Result>(
    task: () => Promise<Result>,
    heldProgress?: SavedTrackProgress,
  ) => Promise<Result>;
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
  /** Moves the playing track between the media element and the engine as the rule asks. */
  syncListeningPlayer: () => Promise<void>;
};

export const createSavedTrackPlaybackRuntimeCore = (
  options: SavedTrackPlaybackControllerOptions,
): SavedTrackPlaybackRuntimeCore => {
  let loadsInFlight = 0;

  const runAsLoad = async <Result>(
    task: () => Promise<Result>,
    heldProgress?: SavedTrackProgress,
  ) => {
    const epoch = options.progressGate.begin(heldProgress);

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
    return runAsLoad(
      () => loadIntoPlayer(playableItem, accessToken, loadOptions),
      loadOptions?.heldProgress,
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
    // Whatever loads now replaces a track still being prepared for the engine,
    // and what was said about the last track no longer applies.
    getListeningTrackLoads().supersede();
    supersedeEngineLoads();
    getListeningFallbackStore().clear();
    cancelActiveLeadIn();
    logDebug('playback', 'load', {
      item: debugLogId(playableItem.source.id),
      kind: isCompositeSource(playableItem.source)
        ? 'composite'
        : isYouTubeSource(playableItem.source)
          ? 'youtube'
          : 'track',
      rule: getListeningRuleState(),
    });

    // A composite or a YouTube video has no Drive file or media element: it
    // loads through its own engine (composite task 3.5, external-music-sources
    // task 3.5), after the player is reset to release the last track.
    if (!hasDriveFile(playableItem.source)) {
      if (loadOptions?.syncActivePlayableItem !== false) {
        options.setActivePlayableItem(playableItem);
      }

      await ensureSavedTrackPlayerReady();

      const isYouTube = isYouTubeSource(playableItem.source);

      return loadCompositeItemIntoPlayer({
        item: playableItem,
        player: getSavedTrackPlayer(),
        kind: isYouTube ? 'youtube' : 'composite',
        loadEngine: (item) =>
          isYouTube
            ? loadYouTubeEngine(item)
            : loadCompositeEngine(item, { accessToken }),
        volume: options.volumeLevelRef.current * getTrackGain(),
        initialPositionSeconds:
          loadOptions?.initialPositionSeconds ??
          playableItem.range.startMs / 1000,
        shouldPlay: loadOptions?.shouldPlay ?? true,
        applyShaping: () => applyAmbientShaping(playableItem.transform),
      });
    }

    const playbackRequest = createSavedTrackPlaybackRequest({
      accessToken,
      playableItem,
    });
    // The item becomes active before anything is awaited (player setup, the
    // web download), so the mini-player and its row show `Loading` in the
    // same frame as the tap (8.33).
    if (loadOptions?.syncActivePlayableItem !== false) {
      options.setActivePlayableItem(playbackRequest.playableItem);
    }

    await ensureSavedTrackPlayerReady();
    const trackPlayer = getSavedTrackPlayer();
    const volume = options.volumeLevelRef.current * getTrackGain();
    const initialPositionSeconds =
      loadOptions?.initialPositionSeconds ??
      playbackRequest.playableItem.range.startMs / 1000;

    // While a microphone is open the track plays through the Web Audio engine
    // (clear-playback-while-listening design Decision 1).
    const isOnEngine = await loadItemOnListeningEngine({
      item: playbackRequest.playableItem,
      accessToken,
      ...getListeningRuleState(),
      player: trackPlayer,
      loads: getListeningTrackLoads(),
      volume,
      initialPositionSeconds,
      shouldPlay: loadOptions?.shouldPlay ?? true,
      applyShaping: () =>
        applyAmbientShaping(playbackRequest.playableItem.transform),
      onFallback: (error) =>
        getListeningFallbackStore().report(
          playbackRequest.playableItem.source.id,
          error,
        ),
    });

    logDebug('playback', 'load-player', {
      item: debugLogId(playbackRequest.playableItem.source.id),
      player: isOnEngine ? 'engine' : 'media-element',
    });

    if (isOnEngine) {
      return playbackRequest.playableItem;
    }

    await trackPlayer.reset();
    await trackPlayer.add({
      ...playbackRequest.track,
      ...getPitchPreservingTrackOptions(
        getSavedTrackPlayerModule().PitchAlgorithm,
      ),
    });
    await trackPlayer.setVolume(volume);
    await applyAmbientShaping(playbackRequest.playableItem.transform);

    await startLoadedItem(
      playbackRequest.playableItem,
      trackPlayer,
      loadOptions,
    );

    return playbackRequest.playableItem;
  };

  const tryAdvanceInPlace = (playableItem: PlayableItem) => {
    if (
      !isPageHidden() ||
      !hasDriveFile(playableItem.source) ||
      getActiveCompositeEngine()
    ) {
      return false;
    }

    const { playableItem: requestedItem, track } =
      createSavedTrackPlaybackRequest({
        accessToken: options.authState.accessToken ?? null,
        playableItem,
      });
    // Its intro plays first when its file is ready (track-lead-in 7.3).
    const leadIn = readyBackgroundLeadIn(requestedItem);

    if (
      track.storedOnly ||
      !trySwapSavedTrackPlayerWebSourceInPlace({
        play: leadIn === null,
        sourceVersion: track.sourceVersion,
        url: track.url,
      })
    ) {
      return false;
    }

    options.setActivePlayableItem(requestedItem);

    if (leadIn) {
      void startBackgroundLeadIn(leadIn);
    }

    // Audio is already playing; volume, shaping and a loop's start follow.
    void runAsLoad(async () => {
      const trackPlayer = getSavedTrackPlayer();
      const startSeconds = requestedItem.range.startMs / 1000;

      await trackPlayer.setVolume(
        options.volumeLevelRef.current * getTrackGain(),
      );
      await applyAmbientShaping(requestedItem.transform);

      // The lead-in returns to the start point itself.
      if (startSeconds > 0 && !leadIn) {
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
    cancelActiveLeadIn();
    disarmStartFromBeginning();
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

    // A YouTube track plays from YouTube, with or without a Drive session.
    return (
      isYouTubeSource(playableItem.source) ||
      canPlayStoredCopies ||
      Boolean(options.authState.accessToken)
    );
  };

  /**
   * Resolves `false` when the load could not start or was superseded by a
   * newer one (its web download was aborted); callers leave state alone then.
   */
  const loadPlayableItem: LoadPlayableItem = async (playableItem, kind) => {
    if (!canLoadPlayableItem(playableItem)) {
      return false;
    }

    const accessToken = options.authState.accessToken ?? null;

    try {
      await loadPlayableItemIntoPlayer(playableItem, accessToken, {
        startKind: kind,
      });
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
      await pauseStoppingLeadIn(getSavedTrackPlayer());
      return true;
    } catch (error) {
      options.setIssue(
        createSavedTrackPlaybackRuntimeIssue(playableItem, error),
      );
      return false;
    }
  };

  const restartFromBeginning = createRestartFromBeginning(
    seekActivePlayableItemTo,
  );

  const resumePlayableItem = async (playableItem: PlayableItem) => {
    if (skipLeadInIfActive()) {
      return;
    }

    options.setIssue(null);
    options.setIsPreparing(true);

    try {
      await ensureSavedTrackPlayerReady();

      // Play after the end, or after `Back to start` while paused, is a start
      // from the beginning, with the intro (track-lead-in 7.1).
      if (isResumeAStart(options, playableItem)) {
        await restartFromBeginning(playableItem, 'start');
        return;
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

  // The track that is playing follows the rule too (design Decision 4).
  const handover = createControllerListeningHandover({
    options,
    applyAmbientShaping,
    isLoadInFlight: () => loadsInFlight > 0,
    loadPlayableItemIntoPlayer,
    readLivePlaybackSnapshot,
    runAsLoad,
  });

  setAppListeningHandover(handover);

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
    syncListeningPlayer: handover.sync,
    tryAdvanceInPlace,
  };
};
