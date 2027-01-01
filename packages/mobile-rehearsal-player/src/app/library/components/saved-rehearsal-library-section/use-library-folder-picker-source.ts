import { indexRehearsalLibraryFolders } from '@org/audio-library-models';
import { useMemo } from 'react';

import type { UseLibraryFilesResult } from '../../saved-rehearsal-library/use-library-files';
import { createLibraryFolderSource } from '../folder-browser/sources/library-folder-source';

/**
 * The library's folders for a folder picker, with `New folder`, and the same
 * folders by id. `source` is null until the tree is read.
 */
export const useLibraryFolderPickerSource = (files: UseLibraryFilesResult) => {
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

  return { foldersById, source };
};
