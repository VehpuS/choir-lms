import { useEffect } from 'react';

import {
  resolvePlaylistPlaybackAdvance,
  type PlaylistPlaybackSession,
} from '../../../playlists/utils/saved-playlist-playback-view-model';
import { prepareBackgroundLeadIn } from '../../utils/saved-track-playback-controller/background-lead-in-advance';
import { resolveNextQueueItemPrefetchRequest } from '../../utils/saved-track-next-item-prefetch';
import { downloadAudioForPeaks } from '../../waveform-peaks/peak-prefetch-download';

/**
 * Downloads the next queue item while the current one plays (web only: the
 * download helper is a no-op on native, which streams). It joins the shared
 * download cache, so the advance finds the bytes already there. The next
 * item's lead-in is rendered as a file then too.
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

    // Its intro's file too, so an advance with the app in the background can
    // play it at once (track-lead-in 7.3).
    if (session) {
      prepareBackgroundLeadIn(
        resolvePlaylistPlaybackAdvance(session).nextPlayableItem,
      );
    }
    // `session` is deliberately not a dependency: only the parts above decide
    // what comes next, and other session changes must not refetch.
  }, [accessToken, currentIndex, isPlaying, queueItems, repeatMode]);
};
