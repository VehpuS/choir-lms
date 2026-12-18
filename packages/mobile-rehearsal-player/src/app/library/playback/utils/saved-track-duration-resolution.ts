import {
  hasDriveFile,
  type ItemStartKind,
  type PlayableItem,
} from '@org/audio-library-models';
import type { Dispatch, SetStateAction } from 'react';

import {
  createSavedTrackPlaybackRuntimeIssue,
  type SavedTrackPlaybackIssue,
  type SavedTrackPlaybackState,
} from './saved-track-playback-view-model';
import { resolvePlaybackScrubPositionSeconds } from './saved-track-playback-timeline';
import {
  getSavedTrackPlayer,
  getSavedTrackPlayerStateMap,
} from './saved-track-player-interop';
import { resolveSavedTrackDurationFromPlayer } from './saved-track-player-runtime';

const trackPlayerState = getSavedTrackPlayerStateMap();

export type LoadPlayableItemIntoPlayer = (
  playableItem: PlayableItem,
  /** `null` plays from the stored copy alone. */
  accessToken: string | null,
  options?: {
    initialPositionSeconds?: number;
    shouldPlay?: boolean;
    syncActivePlayableItem?: boolean;
    /** Keeps showing this while loading: the same item moving to another player. */
    heldProgress?: { buffered: number; duration: number; position: number };
    /**
     * Which start this is, for the item's intro (track-lead-in 3.2). Without
     * one, a load from the item's start is `start` and any other is not one.
     */
    startKind?: ItemStartKind;
  },
) => Promise<PlayableItem>;

type ResolveSavedTrackDurationOptions = {
  accessToken: string | null | undefined;
  activePlayableItem: PlayableItem | null;
  isPreparing: boolean;
  /** The player's own state read before the probe, or null if unavailable. */
  livePlayback: { isPlaying: boolean; positionSeconds: number } | null;
  loadPlayableItemIntoPlayer: LoadPlayableItemIntoPlayer;
  playbackState: SavedTrackPlaybackState | undefined;
  progressDurationSeconds: number;
  progressPositionSeconds: number;
  setIssue: Dispatch<SetStateAction<SavedTrackPlaybackIssue | null>>;
};

export const resolveSavedTrackDuration = async (
  playableItem: PlayableItem,
  options: ResolveSavedTrackDurationOptions,
) => {
  // A composite or a YouTube video has no file to probe: its length comes from
  // its stems, or from YouTube once the video loads.
  if (!hasDriveFile(playableItem.source)) {
    return playableItem.source.durationMs ?? null;
  }

  const accessToken = options.accessToken;

  if (!accessToken) {
    return null;
  }

  if (playableItem.source.durationMs !== undefined) {
    return playableItem.source.durationMs;
  }

  if (
    options.activePlayableItem?.kind === 'track' &&
    options.activePlayableItem.sourceId === playableItem.sourceId &&
    options.progressDurationSeconds > 0
  ) {
    return Math.round(options.progressDurationSeconds * 1000);
  }

  const currentPlayableItem = options.activePlayableItem;
  const shouldRestorePlayback =
    currentPlayableItem !== null && !options.isPreparing;
  const shouldResumePlayback =
    options.livePlayback?.isPlaying ??
    (options.playbackState === trackPlayerState.Playing ||
      options.playbackState === trackPlayerState.Buffering ||
      options.playbackState === trackPlayerState.Loading);

  try {
    return await resolveSavedTrackDurationFromPlayer({
      accessToken,
      playableItem,
    });
  } finally {
    if (currentPlayableItem && shouldRestorePlayback) {
      try {
        const restorePositionSeconds = resolvePlaybackScrubPositionSeconds({
          activePlayableItem: currentPlayableItem,
          requestedPositionSeconds:
            options.livePlayback?.positionSeconds ??
            options.progressPositionSeconds,
        });

        await options.loadPlayableItemIntoPlayer(
          currentPlayableItem,
          accessToken,
          {
            initialPositionSeconds: restorePositionSeconds,
            shouldPlay: shouldResumePlayback,
            syncActivePlayableItem: false,
          },
        );

        if (!shouldResumePlayback) {
          await getSavedTrackPlayer().pause();
        }
      } catch (error) {
        options.setIssue(
          createSavedTrackPlaybackRuntimeIssue(currentPlayableItem, error),
        );
      }
    }
  }
};
