import { isCompositeSource } from '@org/audio-library-models';

import {
  resolvePlaylistPlaybackAdvance,
  type PlaylistPlaybackSession,
} from '../../playlists/utils/saved-playlist-playback-view-model';
import type { PeakPrefetchRequest } from '../waveform-peaks/peak-prefetch';
import { createSavedTrackPlaybackRequest } from './saved-track-playback-view-model';

/**
 * What to download ahead of time so the queue can advance without a fetch.
 *
 * On web a whole Drive file is downloaded before it can play. When that happens
 * at the moment the previous item ends, an iOS PWA (above all in Low Power Mode,
 * which suspends a page that is not making sound) is suspended during the gap
 * and the queue never resumes. Fetching the next item while the current one is
 * still playing keeps the advance to a cache hit.
 *
 * Returns null when there is nothing worth fetching: no next item, a composite
 * (it prepares its own stems), the same file as the current item (already
 * cached), or no sign-in (stored copies are read from the device).
 */
export const resolveNextQueueItemPrefetchRequest = (options: {
  accessToken: string | null;
  session: PlaylistPlaybackSession | null;
}): PeakPrefetchRequest | null => {
  const { accessToken, session } = options;

  if (!session || accessToken === null) {
    return null;
  }

  const currentItem = session.queue.items[session.currentIndex];
  const { nextPlayableItem } = resolvePlaylistPlaybackAdvance(session);

  if (
    !nextPlayableItem ||
    isCompositeSource(nextPlayableItem.source) ||
    nextPlayableItem.source.driveFileId === currentItem?.source.driveFileId
  ) {
    return null;
  }

  const { track } = createSavedTrackPlaybackRequest({
    accessToken,
    playableItem: nextPlayableItem,
  });

  // Offline, the request falls back to the stored copy and carries no headers.
  if (track.storedOnly || Object.keys(track.headers).length === 0) {
    return null;
  }

  return {
    headers: track.headers,
    url: track.url,
    version: track.sourceVersion,
  };
};
