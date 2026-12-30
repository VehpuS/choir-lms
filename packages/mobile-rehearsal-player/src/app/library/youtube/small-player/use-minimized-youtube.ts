import { isYouTubeSource, type PlayableItem } from '@org/audio-library-models';
import { useEffect, useRef } from 'react';

import {
  setFloatingVideoWanted,
  useFloatingVideo,
} from '../../../components/floating-video/floating-video-store';
import type { SavedTrackPlaybackState } from '../../playback/utils/saved-track-playback-view-model';
import type { PlaylistPlaybackSession } from '../../playlists/utils/saved-playlist-playback-view-model';
import { useActiveYouTubeEngine } from '../player/use-active-youtube-engine';
import { isQueueAdvance } from './small-player-model';

type QueueItems = PlaylistPlaybackSession['queue']['items'];

// The states a video is left in; the others only pass (it loads, or waits for
// the first tap an iPhone asks for), so minimizing then keeps the video.
const AT_REST: ReadonlySet<SavedTrackPlaybackState | undefined> = new Set([
  'ended',
  'error',
  'paused',
  'stopped',
]);

/**
 * Keeps the small player wanted while the shell plays a YouTube video, and
 * opens the playback screen for a video the person starts
 * (youtube-small-player design 2 and 7).
 */
export const useMinimizedYouTube = ({
  activePlayableItem,
  activePlaylistSession,
  isFullPlayerOpen,
  onOpenFullPlayer,
  playbackState,
}: {
  activePlayableItem: PlayableItem | null;
  activePlaylistSession: PlaylistPlaybackSession | null;
  /** The playback screen shows the video itself. */
  isFullPlayerOpen: boolean;
  onOpenFullPlayer: () => void;
  playbackState: SavedTrackPlaybackState | undefined;
}) => {
  const itemId = activePlayableItem?.id ?? null;
  const isYouTube =
    activePlayableItem !== null && isYouTubeSource(activePlayableItem.source);
  const isSomethingOpen = useFloatingVideo(
    ({ surfaces }) => surfaces.length > 0,
  );
  const queue = activePlaylistSession?.queue.items ?? null;
  const queueBefore = useRef<QueueItems | null>(null);

  useEffect(() => {
    if (!isYouTube) {
      setFloatingVideoWanted(false);
      return;
    }

    setFloatingVideoWanted(true);

    // A queue moves on where the person left the player; a video they start
    // opens it.
    if (!isQueueAdvance(queueBefore.current, queue)) {
      onOpenFullPlayer();
    }
    // Only a new item asks where to play; the rest is read as it is then.
  }, [isYouTube, itemId]);

  // After the effect above, so that one compares with the queue before. A new
  // queue counts from its first item on, not while the last one still plays.
  const queuedItemId =
    activePlaylistSession?.queue.items[activePlaylistSession.currentIndex]
      ?.id ?? null;

  useEffect(() => {
    if (queue === null || queuedItemId === itemId) {
      queueBefore.current = queue;
    }
  }, [itemId, queue, queuedItemId]);

  // Minimizing a playing video shows it small, and a paused one not. What is
  // open over the player may pause it for a moment, so that is left out.
  useEffect(() => {
    if (!isYouTube || !isFullPlayerOpen || isSomethingOpen) {
      return;
    }

    if (playbackState === 'playing') {
      setFloatingVideoWanted(true);
    } else if (AT_REST.has(playbackState)) {
      setFloatingVideoWanted(false);
    }
  }, [isFullPlayerOpen, isSomethingOpen, isYouTube, playbackState]);

  // A video YouTube will not play has no player to show: the playback screen
  // says so and links to it.
  const { issue } = useActiveYouTubeEngine();
  const isUnavailable = isYouTube && issue?.kind === 'unavailable';

  useEffect(() => {
    if (isUnavailable) {
      onOpenFullPlayer();
    }
  }, [isUnavailable, itemId]);

  return {
    /** Play cannot start such a video; the playback screen says why. */
    openIfUnavailable: () => {
      if (isUnavailable) {
        onOpenFullPlayer();
      }
    },
  };
};
