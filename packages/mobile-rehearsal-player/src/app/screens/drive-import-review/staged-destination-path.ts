import {
  getFolderAncestorPath,
  type RehearsalLibraryFoldersById,
} from '@org/audio-library-models';

import type { FolderBrowserLocation } from '../../library/components/folder-browser/model/navigation';

/**
 * Where the import review's folder picker opens when Files staged a folder
 * (`Add tracks from Drive` in a folder): that folder, with its ancestors, so
 * the import lands where the user started. Undefined when nothing is staged
 * or the folder is gone, which leaves the picker on its last destination.
 */
export const resolveStagedDestinationPath = (options: {
  foldersById: RehearsalLibraryFoldersById;
  rootId: string | undefined;
  stagedFolderId: string | null;
}): readonly FolderBrowserLocation[] | undefined => {
  const { foldersById, rootId, stagedFolderId } = options;

  if (!stagedFolderId || !rootId) {
    return undefined;
  }

  const path = getFolderAncestorPath(stagedFolderId, foldersById).map(
    (folder) => ({ id: folder.id, name: folder.name, rootId }),
  );

  return path.length > 0 ? path : undefined;
};
