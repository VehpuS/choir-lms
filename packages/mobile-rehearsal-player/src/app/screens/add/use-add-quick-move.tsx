import type { RehearsalLibraryFileLinkNode } from '@org/audio-library-models';
import { useState } from 'react';

import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';
import {
  createDriveTrackMovedFeedback,
  type DriveTrackSavedFeedback,
} from './drive-track-saved-feedback';
import { QuickMoveSheet } from './quick-move-sheet';

type QuickMoveTarget = {
  fileLink: RehearsalLibraryFileLinkNode;
  trackName: string;
};

/** The file link that places a saved track in Files, if the tree has it yet. */
export const findTrackFileLink = (
  fileLinks: readonly RehearsalLibraryFileLinkNode[],
  trackId: string,
): RehearsalLibraryFileLinkNode | null =>
  fileLinks.find(
    (link) => link.entityKind === 'track' && link.entityId === trackId,
  ) ?? null;

/**
 * The `Move…` and `Open` actions of Add's `Saved to library` card
 * (unified-folder-browser 5.1, 5.2). The picker stays open on its own even if
 * the card times out behind it, and a move replaces the card with
 * `Moved to <folder>`.
 */
export const useAddQuickMove = (options: {
  files: UseLibraryFilesResult;
  onOpenLibraryFolder: (folderId: string) => void;
  showFeedback: (feedback: DriveTrackSavedFeedback) => void;
}) => {
  const { files, onOpenLibraryFolder, showFeedback } = options;
  const [target, setTarget] = useState<QuickMoveTarget | null>(null);

  const move = (feedback: DriveTrackSavedFeedback) => {
    const fileLink = findTrackFileLink(files.fileLinks, feedback.id);

    if (fileLink) {
      setTarget({ fileLink, trackName: feedback.message });
    }
  };

  const open = (feedback: DriveTrackSavedFeedback) => {
    const folderId =
      feedback.folderId ??
      findTrackFileLink(files.fileLinks, feedback.id)?.parentFolderId ??
      files.rootFolderId;

    if (folderId) {
      onOpenLibraryFolder(folderId);
    }
  };

  const sheet = target ? (
    <QuickMoveSheet
      fileLink={target.fileLink}
      files={files}
      onClose={() => setTarget(null)}
      onMoved={(folder) => {
        showFeedback(
          createDriveTrackMovedFeedback({
            folder,
            trackId: target.fileLink.entityId,
            trackName: target.trackName,
          }),
        );
      }}
      trackName={target.trackName}
    />
  ) : null;

  return { move, open, sheet };
};
