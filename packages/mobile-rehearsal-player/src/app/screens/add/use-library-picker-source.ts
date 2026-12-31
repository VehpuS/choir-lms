import { indexRehearsalLibraryFolders } from '@org/audio-library-models';
import { useMemo } from 'react';

import { createLibraryFolderSource } from '../../library/components/folder-browser/sources/library-folder-source';
import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';

/**
 * The library as a folder picker source for Add's sheets (quick move, Save
 * to…) and the Drive import review: it can make a folder, and it knows which folders still exist.
 */
export const useLibraryPickerSource = (
  files: Pick<UseLibraryFilesResult, 'clearIssue' | 'createFolder' | 'tree'>,
) => {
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

  return {
    folderExists: (folderId: string) => foldersById.has(folderId),
    source,
  };
};
