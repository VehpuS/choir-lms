import type { PlacementItem, PlacementMode } from '@org/audio-library-runtime';
import {
  getFolderAncestorPath,
  indexRehearsalLibraryFolders,
} from '@org/audio-library-models';
import { useMemo } from 'react';

import { FolderPickerSheet } from '../components/folder-browser';
import type { FolderPickerChooseResult } from '../components/folder-browser/model/folder-picker-flow';
import type { FolderBrowserLocation } from '../components/folder-browser/model/navigation';
import { createLibraryFolderSource } from '../components/folder-browser/sources/library-folder-source';
import type { UseLibraryFilesResult } from '../saved-rehearsal-library/use-library-files';
import {
  buildBulkDestinationRule,
  describeBulkDestinationEyebrow,
  getBulkDestinationVerb,
  getBulkSelectionOriginFolderId,
} from './files-bulk-destination-picker-model';

type FilesBulkDestinationPickerSheetProps = {
  files: UseLibraryFilesResult;
  /** The nodes the copy or move acts on, read when the sheet opens. */
  items: readonly PlacementItem[];
  mode: PlacementMode | null;
  onChoose: (destinationFolderId: string) => Promise<FolderPickerChooseResult>;
  onClose: () => void;
};

/**
 * A bulk `Move` / `Copy` destination, in the shared folder picker (task 4.2).
 * It opens in the folder Files shows (or the selection's own folder) and
 * shares its recent destinations with every library move.
 */
export const FilesBulkDestinationPickerSheet = ({
  files,
  items,
  mode,
  onChoose,
  onClose,
}: FilesBulkDestinationPickerSheetProps) => {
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

  if (!mode || !source) {
    return null;
  }

  const originFolderId = getBulkSelectionOriginFolderId(items);
  const startFolderId =
    files.explorer?.currentFolder.id ?? originFolderId ?? '';
  const initialPath: FolderBrowserLocation[] = getFolderAncestorPath(
    startFolderId,
    foldersById,
  ).map((folder) => ({
    id: folder.id,
    name: folder.name,
    rootId: source.roots[0].id,
  }));

  return (
    <FolderPickerSheet
      eyebrow={describeBulkDestinationEyebrow(mode, items.length)}
      folderExists={(folderId) => foldersById.has(folderId)}
      initialPath={initialPath.length > 0 ? initialPath : undefined}
      isVisible
      onChoose={(folder) => onChoose(folder.id)}
      onClose={onClose}
      originFolderId={originFolderId}
      recentPurpose="library-move"
      rootEyebrow="Library"
      rule={buildBulkDestinationRule({ foldersById, items, mode })}
      searchEverywhereLabel="the whole library"
      source={source}
      title="Choose a folder"
      verb={getBulkDestinationVerb(mode)}
    />
  );
};
