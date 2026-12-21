import { createYouTubeSource } from '@org/audio-library-models';
import { useEffect, useState } from 'react';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import { YouTubeTrackSheet } from './components/youtube-track-sheet';
import {
  fetchYouTubeTitle,
  hasSeenYouTubeNotice,
  markYouTubeNoticeSeen,
} from './youtube-add-model';
import {
  subscribeToYouTubeTrackRequests,
  type YouTubeTrackRequest,
} from './youtube-track-requests';

type YouTubeTrackHostProps = {
  library: {
    saveSource: (
      source: DriveLibrarySource,
      parentFolderId?: string,
    ) => Promise<boolean>;
  };
};

/**
 * Opens `Add from YouTube` when the Files create menu asks for it, and files
 * the video as a track in the folder the menu was opened in.
 */
export const YouTubeTrackHost = ({ library }: YouTubeTrackHostProps) => {
  const [request, setRequest] = useState<YouTubeTrackRequest | null>(null);
  const [showNotice, setShowNotice] = useState(false);

  useEffect(
    () =>
      subscribeToYouTubeTrackRequests((next) => {
        setShowNotice(!hasSeenYouTubeNotice());
        setRequest(next);
      }),
    [],
  );

  if (!request) {
    return null;
  }

  return (
    <YouTubeTrackSheet
      destinationLabel={request.folderName}
      onAdd={async ({ videoId, name }) => {
        const title = name.trim() || (await fetchYouTubeTitle(videoId)) || '';
        const source = {
          ...createYouTubeSource({ videoId, name: title }),
          locationLabel: 'YouTube',
        } satisfies DriveLibrarySource;
        const didAdd = await library.saveSource(source, request.folderId);

        if (didAdd) {
          markYouTubeNoticeSeen();
        }

        return didAdd ? 'added' : 'failed';
      }}
      onClose={() => setRequest(null)}
      showNotice={showNotice}
    />
  );
};
