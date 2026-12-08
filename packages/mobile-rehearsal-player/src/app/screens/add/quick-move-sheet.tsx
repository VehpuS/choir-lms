import {
  indexRehearsalLibraryFolders,
  type RehearsalLibraryFileLinkNode,
} from '@org/audio-library-models';
import { useMemo } from 'react';

import { FolderPickerSheet } from '../../library/components/folder-browser';
import { blockMoveToOrigin } from '../../library/components/folder-browser/model/destination-rules';
import type { FolderPickerChooseResult } from '../../library/components/folder-browser/model/folder-picker-flow';
import { createLibraryFolderSource } from '../../library/components/folder-browser/sources/library-folder-source';
import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';

const QUICK_MOVE_FAILED = {
  message: 'The track could not be moved to that folder.',
  title: 'Could not move track',
};

type QuickMoveSheetProps = {
  fileLink: RehearsalLibraryFileLinkNode;
  files: UseLibraryFilesResult;
  onClose: () => void;
  onMoved: (folder: { id: string; name: string }) => void;
  trackName: string;
};

/**
 * `Move…` on Add's `Saved to library` card (unified-folder-browser 5.2): the
 * library move picker for the track just saved. It shares recent destinations
 * with every library move, so it opens at the last folder chosen and a second
 * move is two taps.
 */
export const QuickMoveSheet = ({
  fileLink,
  files,
  onClose,
  onMoved,
  trackName,
}: QuickMoveSheetProps) => {
  const { tree } = files;
  const source = useMemo(
    () =>
      tree
        ? createLibraryFolderSource({
            createFolder: async (parentFolderId, name) => {
              const result = await files.createFolder(name, { parentFolderId });

              // The picker shows the issue itself, not the Files banner.
              files.clearIssue();

              return result;
            },
            tree,
          })
        : null,
    // `files` is a fresh object each render; the tree is what the source reads.
    [tree],
  );
  const foldersById = useMemo(
    () => indexRehearsalLibraryFolders(tree?.folders ?? []),
    [tree],
  );

  if (!source) {
    return null;
  }

  const choose = async (folder: {
    id: string;
    name: string;
  }): Promise<FolderPickerChooseResult> => {
    const result = await files.moveFileLink({
      destinationFolderId: folder.id,
      fileLink,
    });

    if (result.didComplete) {
      onMoved(folder);

      return { status: 'done' };
    }

    // Shown in the picker, above its footer, not as the Files banner.
    files.clearIssue();

    return {
      issue: {
        message: result.issue?.message ?? QUICK_MOVE_FAILED.message,
        title: result.issue?.title ?? QUICK_MOVE_FAILED.title,
      },
      status: 'issue',
    };
  };

  return (
    <FolderPickerSheet
      eyebrow={`Move “${trackName}”`}
      folderExists={(folderId) => foldersById.has(folderId)}
      isVisible
      onChoose={(folder) => choose(folder)}
      onClose={onClose}
      originFolderId={fileLink.parentFolderId}
      recentPurpose="library-move"
      rootEyebrow="Library"
      rule={blockMoveToOrigin(fileLink.parentFolderId)}
      searchEverywhereLabel="the whole library"
      source={source}
      title="Choose a folder"
      verb="Move"
    />
  );
};
