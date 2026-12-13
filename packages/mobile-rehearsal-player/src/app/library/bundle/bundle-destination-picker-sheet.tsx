import {
  indexRehearsalLibraryFolders,
  type RehearsalLibraryFileTree,
} from '@org/audio-library-models';
import { useMemo } from 'react';

import { FolderPickerSheet } from '../components/folder-browser';
import { createLibraryFolderSource } from '../components/folder-browser/sources/library-folder-source';

/** Shared with the Drive import review: both add new things to the library. */
const IMPORT_RECENT_PURPOSE = 'library-import';
const NEW_FOLDER_NOTE =
  'A new folder is created here. Your existing folders and tracks are not changed.';

type BundleDestinationPickerSheetProps = {
  /** What is being added, over the title (`Add “Spring concert”`). */
  eyebrow: string;
  onAdd: (destinationFolderId: string) => void;
  onClose: () => void;
  tree: RehearsalLibraryFileTree;
};

/**
 * Where an imported or restored bundle goes (task 4.4): the shared folder
 * picker over the library as it was when the step opened, opening at the
 * last import destination. `Add here` starts the import; the flow's running
 * step replaces the sheet.
 */
export const BundleDestinationPickerSheet = ({
  eyebrow,
  onAdd,
  onClose,
  tree,
}: BundleDestinationPickerSheetProps) => {
  const source = useMemo(() => createLibraryFolderSource({ tree }), [tree]);
  const foldersById = useMemo(
    () => indexRehearsalLibraryFolders(tree.folders),
    [tree],
  );

  return (
    <FolderPickerSheet
      eyebrow={eyebrow}
      folderExists={(folderId) => foldersById.has(folderId)}
      footerNote={NEW_FOLDER_NOTE}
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
