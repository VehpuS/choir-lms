import type {
  PlayableItem,
  RehearsalQueueMode,
  RepeatMode,
} from '@org/audio-library-models';
import { shuffleItems } from '@org/audio-library-runtime';

import type { PlaylistPlaybackSession } from './saved-playlist-playback-view-model';

// The `Current queue` session that holds items played outside a saved playlist.
const TRANSIENT_QUEUE_PLAYLIST_ID = 'transient-queue';
const TRANSIENT_QUEUE_PLAYLIST_NAME = 'Current queue';

export const dedupePlayableItems = (items: PlayableItem[]): PlayableItem[] => {
  const seenItemIds = new Set<string>();

  return items.filter((item) => {
    if (seenItemIds.has(item.id)) {
      return false;
    }

    seenItemIds.add(item.id);
    return true;
  });
};

export const createTransientPlaybackSession = (options: {
  activePlayableItem: PlayableItem;
  repeatMode: RepeatMode;
}): PlaylistPlaybackSession => {
  return {
    currentIndex: 0,
    hasCompleted: false,
    playlistId: TRANSIENT_QUEUE_PLAYLIST_ID,
    playlistName: TRANSIENT_QUEUE_PLAYLIST_NAME,
    queue: {
      items: [options.activePlayableItem],
      mode: 'ordered',
      playlistId: TRANSIENT_QUEUE_PLAYLIST_ID,
      repeatMode: options.repeatMode,
    },
    requestedItemCount: 1,
  } satisfies PlaylistPlaybackSession;
};

/**
 * A `Current queue` session over a list of items. Shuffle mode shuffles the
 * whole list (nothing is playing yet) and keeps the given order in
 * `unshuffledItems`, so switching back to ordered restores it, the same
 * contract `rebuildQueueSessionForMode` keeps for a running queue.
 */
export const createTransientPlaybackSessionFromItems = (options: {
  items: PlayableItem[];
  mode?: RehearsalQueueMode;
  random?: () => number;
  repeatMode: RepeatMode;
}): PlaylistPlaybackSession => {
  const isShuffled = options.mode === 'shuffle';

  return {
    currentIndex: 0,
    hasCompleted: false,
    playlistId: TRANSIENT_QUEUE_PLAYLIST_ID,
    playlistName: TRANSIENT_QUEUE_PLAYLIST_NAME,
    queue: {
      items: isShuffled
        ? shuffleItems(options.items, options.random)
        : options.items,
      mode: isShuffled ? 'shuffle' : 'ordered',
      playlistId: TRANSIENT_QUEUE_PLAYLIST_ID,
      repeatMode: options.repeatMode,
    },
    requestedItemCount: options.items.length,
    ...(isShuffled ? { unshuffledItems: options.items } : {}),
  } satisfies PlaylistPlaybackSession;
};

export const isTransientQueueSession = (
  session: PlaylistPlaybackSession | null,
) => {
  return session?.playlistId === TRANSIENT_QUEUE_PLAYLIST_ID;
};

export const canShowQueuePlaylistActions = (
  session: PlaylistPlaybackSession | null,
) => {
  return session !== null && session.queue.items.length > 0;
};

export const canUpdateQueuePlaylist = (
  session: PlaylistPlaybackSession | null,
) => {
  return (
    canShowQueuePlaylistActions(session) && !isTransientQueueSession(session)
  );
};
