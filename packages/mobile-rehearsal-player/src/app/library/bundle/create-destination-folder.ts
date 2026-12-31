import type { LibraryBundleInput } from '@org/audio-library-runtime';

import { createLibraryFolder } from '../saved-rehearsal-library/create-library-folder';
import type { LibraryFilesIssue } from '../saved-rehearsal-library/library-files-operation-helpers';
import type { BundleImportDependencies } from './bundle-service-types';

export type CreateDestinationFolderResult =
  | { status: 'created'; folderId: string; library: LibraryBundleInput }
  | { status: 'failed'; issue: LibraryFilesIssue };

/**
 * Makes a folder while the user chooses where an import goes. It is kept even
 * when the import is then cancelled, as in every other folder picker, so the
 * screens reload to show it.
 */
export const createDestinationFolder = async (
  deps: Pick<BundleImportDependencies, 'library'>,
  parentFolderId: string,
  name: string,
): Promise<CreateDestinationFolderResult> => {
  const input = await deps.library.load();
  const result = await createLibraryFolder({
    entityCollections: {
      savedLoops: input.loops,
      savedPlaylists: input.playlists,
      savedSources: input.sources,
    },
    name,
    ownerId: deps.library.ownerId,
    parentFolderId,
    repository: deps.library.repository,
    tree: input.tree,
  });

  if (result.status === 'failed') {
    return result;
  }

  // The folder is saved; a screen that fails to reload does not undo that.
  await deps.library.onLibraryChanged().catch(() => undefined);

  return {
    folderId: result.folderId,
    library: { ...input, tree: result.tree },
    status: 'created',
  };
};
