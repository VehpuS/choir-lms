import { useEffect } from 'react';

import type { PlaylistPlaybackSession } from '../../../playlists/utils/saved-playlist-playback-view-model';
import { resolveNextQueueItemPrefetchRequest } from '../../utils/saved-track-next-item-prefetch';
import { downloadAudioForPeaks } from '../../waveform-peaks/peak-prefetch-download';

/**
 * Downloads the next queue item while the current one plays (web only: the
 * download helper is a no-op on native, which streams). It joins the shared
 * download cache, so the advance finds the bytes already there.
 */
export const useNextQueueItemPrefetch = (options: {
  accessToken: string | null;
  isPlaying: boolean;
  session: PlaylistPlaybackSession | null;
}) => {
  const { accessToken, isPlaying, session } = options;
  const currentIndex = session?.currentIndex;
  const queueItems = session?.queue.items;
  const repeatMode = session?.queue.repeatMode;

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    const request = resolveNextQueueItemPrefetchRequest({
      accessToken,
      session,
    });

    if (request) {
      // Failure is fine: the advance then downloads as it always did.
      void downloadAudioForPeaks(request);
    }
    // `session` is deliberately not a dependency: only the parts above decide
    // what comes next, and other session changes must not refetch.
  }, [accessToken, currentIndex, isPlaying, queueItems, repeatMode]);
};
