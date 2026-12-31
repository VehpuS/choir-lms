import {
  indexRehearsalLibraryFolders,
  type RehearsalLibraryFileTree,
} from '@org/audio-library-models';
import { useMemo } from 'react';

import { FolderPickerSheet } from '../components/folder-browser';
import {
  createLibraryFolderSource,
  type LibraryCreateFolderOutcome,
} from '../components/folder-browser/sources/library-folder-source';

/** Shared with the Drive import review: both add new things to the library. */
const IMPORT_RECENT_PURPOSE = 'library-import';

/** Names the import's own folder, so it does not read as the `New folder` below it. */
export const describeImportFolderNote = (importFolderName: string) =>
  `The import goes in its own folder here, “${importFolderName}”. Your existing folders and tracks are not changed.`;

type BundleDestinationPickerSheetProps = {
  /** What is being added, over the title (`Add “Spring concert”`). */
  eyebrow: string;
  onAdd: (destinationFolderId: string) => void;
  onClose: () => void;
  onCreateFolder: (
    parentFolderId: string,
    name: string,
  ) => Promise<LibraryCreateFolderOutcome>;
  /** The folder the import makes for itself inside the one shown. */
  resolveImportFolderName: (destinationFolderId: string) => string;
  /** With the folders made here, which rebuild it. */
  tree: RehearsalLibraryFileTree;
};

/**
 * Where an imported or restored bundle goes (task 4.4): the shared folder
 * picker over the library as it was when the step opened, opening at the
 * last import destination, with `New folder` as in every other picker. `Add here` starts the import; the flow's running
 * step replaces the sheet.
 */
export const BundleDestinationPickerSheet = ({
  eyebrow,
  onAdd,
  onClose,
  onCreateFolder,
  resolveImportFolderName,
  tree,
}: BundleDestinationPickerSheetProps) => {
  const source = useMemo(
    () => createLibraryFolderSource({ createFolder: onCreateFolder, tree }),
    [onCreateFolder, tree],
  );
  const foldersById = useMemo(
    () => indexRehearsalLibraryFolders(tree.folders),
    [tree],
  );

  return (
    <FolderPickerSheet
      eyebrow={eyebrow}
      folderExists={(folderId) => foldersById.has(folderId)}
      footerNote={(folder) =>
        describeImportFolderNote(resolveImportFolderName(folder.id))
      }
      isVisible
      onChoose={(folder) => {
        onAdd(folder.id);
        return { status: 'done' };
      }}
      onClose={onClose}
      recentPurpose={IMPORT_RECENT_PURPOSE}
      rootEyebrow="Library"
      searchEverywhereLabel="the whole library"
      source={source}
      title="Choose a folder"
      verb="Add"
    />
  );
};
