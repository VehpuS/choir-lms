import type { RehearsalLibraryFolderNode } from './rehearsal-domain.ts';

export type RehearsalLibraryFoldersById = ReadonlyMap<
  string,
  RehearsalLibraryFolderNode
>;

/** Indexes library folders by id, for the path and containment helpers. */
export const indexRehearsalLibraryFolders = (
  folders: readonly RehearsalLibraryFolderNode[],
): RehearsalLibraryFoldersById => {
  return new Map(folders.map((folder) => [folder.id, folder]));
};

/**
 * The folders from the top of the tree down to `folderId`, the folder itself
 * last: a folder browser's breadcrumb and the path it reopens a folder at.
 * Empty when the folder is unknown. A parent missing from the index ends the
 * path there, and a parent cycle (corrupt data) is walked only once.
 */
export const getFolderAncestorPath = (
  folderId: string,
  foldersById: RehearsalLibraryFoldersById,
): RehearsalLibraryFolderNode[] => {
  const path: RehearsalLibraryFolderNode[] = [];
  const visited = new Set<string>();
  let current = foldersById.get(folderId);

  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    path.push(current);
    current = current.parentFolderId
      ? foldersById.get(current.parentFolderId)
      : undefined;
  }

  return path.reverse();
};

/**
 * Whether `folderId` is one of `folderIds` or inside one of them. A move to
 * such a folder would put a moved folder inside itself, so destination
 * pickers refuse it up front.
 */
export const isFolderInsideAny = (
  folderId: string,
  folderIds: ReadonlySet<string>,
  foldersById: RehearsalLibraryFoldersById,
): boolean => {
  if (folderIds.size === 0) {
    return false;
  }

  return getFolderAncestorPath(folderId, foldersById).some((folder) =>
    folderIds.has(folder.id),
  );
};
