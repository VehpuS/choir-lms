import type { PlayableItem } from '@org/audio-library-models';

import {
  resolvePlaylistPlaybackAdvance,
  resolvePlaylistPlaybackRewind,
} from '../../../playlists/utils/saved-playlist-playback-view-model';
import { createSavedTrackPlaybackRuntimeIssue } from '../saved-track-playback-view-model';
import { getSavedTrackPlayer } from '../saved-track-player-interop';
import { holdSavedTrackPlayerWebElementSource } from '../saved-track-player-web-load';
import { createBackToStart } from './back-to-start';
import type { SavedTrackPlaybackRuntimeCommands } from './runtime-commands';
import {
  isSameQueuePosition,
  type SavedTrackPlaybackControllerOptions,
  trackPlayerState,
} from './shared';

export const createSavedTrackPlaybackQueueCommands = (
  options: SavedTrackPlaybackControllerOptions,
  runtimeCommands: Pick<
    SavedTrackPlaybackRuntimeCommands,
    | 'canLoadPlayableItem'
    | 'loadPlayableItem'
    | 'restartFromBeginning'
    | 'seekActivePlayableItemTo'
    | 'tryAdvanceInPlace'
  >,
) => {
  const advancePlaylistPlayback = async () => {
    const currentSession = options.activePlaylistSessionRef.current;
    const currentPlayableItem = options.activePlayableItemRef.current;

    if (
      !currentSession ||
      !currentPlayableItem ||
      options.isAdvancingPlaylistRef.current
    ) {
      return;
    }

    options.isAdvancingPlaylistRef.current = true;
    options.setIssue(null);

    try {
      const { nextPlayableItem, nextSession } =
        resolvePlaylistPlaybackAdvance(currentSession);

      if (!nextPlayableItem) {
        options.setActivePlaylistSession(nextSession);
        const trackPlayer = getSavedTrackPlayer();

        await trackPlayer.pause();
        await trackPlayer.seekTo(currentPlayableItem.range.startMs / 1000);
        return;
      }

      // Paired with the `finally` below, including the early return.
      options.setIsPreparing(true);

      if (!runtimeCommands.canLoadPlayableItem(nextPlayableItem)) {
        return;
      }

      // The queue moves on as soon as the next item starts loading, so queue
      // controls never wait on its download. The advance guard only covers
      // choosing the next item: a further skip during the download supersedes
      // it rather than being ignored.
      options.setActivePlaylistSession(nextSession);

      // Synchronous, before anything is awaited: with the screen locked the
      // page runs only while audio plays, so the next item must start now.
      if (runtimeCommands.tryAdvanceInPlace(nextPlayableItem)) {
        return;
      }

      options.isAdvancingPlaylistRef.current = false;

      // The web audio element keeps its source through the swap, so the next
      // item starts on an element that was just playing (iOS refuses a
      // `play()` that no tap started on one that was emptied).
      const releaseElementSource = holdSavedTrackPlayerWebElementSource();

      try {
        await runtimeCommands.loadPlayableItem(
          nextPlayableItem,
          'queue-advance',
        );
      } finally {
        releaseElementSource();
      }
    } catch (error) {
      options.setIssue(
        createSavedTrackPlaybackRuntimeIssue(currentPlayableItem, error),
      );
    } finally {
      options.setIsPreparing(false);
      options.isAdvancingPlaylistRef.current = false;
    }
  };

  // Previous back to this item's start is a start too (track-lead-in
  // Decision 2 and 7.1).
  const backToStart = createBackToStart(options, runtimeCommands);

  return {
    advancePlaylistPlayback,
    /** `Back to start` (7.1): the loaded item, queue or not. */
    async backToStart() {
      const currentPlayableItem = options.activePlayableItemRef.current;

      if (!currentPlayableItem) {
        return;
      }

      options.setIssue(null);

      try {
        await backToStart(currentPlayableItem);
      } catch (error) {
        options.setIssue(
          createSavedTrackPlaybackRuntimeIssue(currentPlayableItem, error),
        );
      }
    },
    async playNextQueueItem() {
      if (!options.activePlaylistSessionRef.current) {
        return;
      }

      await advancePlaylistPlayback();
    },
    async playPreviousQueueItem() {
      const currentPlayableItem = options.activePlayableItemRef.current;
      const currentSession = options.activePlaylistSessionRef.current;

      if (!currentPlayableItem) {
        return;
      }

      options.setIssue(null);

      if (!currentSession) {
        try {
          await backToStart(currentPlayableItem);
        } catch (error) {
          options.setIssue(
            createSavedTrackPlaybackRuntimeIssue(currentPlayableItem, error),
          );
        }

        return;
      }

      const { previousPlayableItem, previousSession } =
        resolvePlaylistPlaybackRewind(currentSession);

      if (!previousPlayableItem) {
        return;
      }

      if (isSameQueuePosition(previousPlayableItem, currentPlayableItem)) {
        try {
          await backToStart(currentPlayableItem);
          options.setActivePlaylistSession(previousSession);
        } catch (error) {
          options.setIssue(
            createSavedTrackPlaybackRuntimeIssue(currentPlayableItem, error),
          );
        }

        return;
      }

      if (!runtimeCommands.canLoadPlayableItem(previousPlayableItem)) {
        return;
      }

      options.setActivePlaylistSession(previousSession);
      options.setIsPreparing(true);

      try {
        await runtimeCommands.loadPlayableItem(
          previousPlayableItem,
          'queue-previous',
        );
      } catch (error) {
        options.setIssue(
          createSavedTrackPlaybackRuntimeIssue(previousPlayableItem, error),
        );
      } finally {
        options.setIsPreparing(false);
      }
    },
  };
};
