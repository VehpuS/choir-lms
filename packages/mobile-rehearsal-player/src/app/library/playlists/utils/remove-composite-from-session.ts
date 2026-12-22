import {
  isItemOfComposite,
  type PlayableItem,
} from '@org/audio-library-models';

import type { PlaylistPlaybackSession } from './saved-playlist-playback-view-model';

/**
 * Takes a deleted composite out of the queue (composite-tracks 12.13). When it
 * is the item that was playing the session ends, since the player is cleared
 * too; otherwise the other items keep their order and the current one stays
 * current.
 */
export const removeCompositeFromPlaybackSession = (
  session: PlaylistPlaybackSession | null,
  compositeId: string,
): PlaylistPlaybackSession | null => {
  if (!session) {
    return session;
  }

  // The composite's loops play its audio too, so they leave with it.
  const isDeleted = (item: PlayableItem) =>
    isItemOfComposite(item, compositeId);
  const { items } = session.queue;
  const current = items[session.currentIndex];

  if (current && isDeleted(current)) {
    return null;
  }

  const kept = items.filter((item) => !isDeleted(item));

  if (kept.length === items.length) {
    return session;
  }

  const removedBeforeCurrent = items
    .slice(0, session.currentIndex)
    .filter(isDeleted).length;

  return {
    ...session,
    currentIndex: session.currentIndex - removedBeforeCurrent,
    requestedItemCount: Math.max(
      0,
      session.requestedItemCount - (items.length - kept.length),
    ),
    queue: { ...session.queue, items: kept },
  };
};
