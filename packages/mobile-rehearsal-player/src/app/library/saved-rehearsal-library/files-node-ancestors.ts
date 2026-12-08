import {
  getFolderAncestorPath,
  indexRehearsalLibraryFolders,
  type RehearsalLibraryFileTree,
  type RehearsalLibraryFoldersById,
} from '@org/audio-library-models';

export type NodeParents = {
  foldersById: RehearsalLibraryFoldersById;
  /** A node's parent folder, for folders and file links alike. */
  parentByNodeId: ReadonlyMap<string, string | null>;
};

export const getNodeParents = (
  tree: RehearsalLibraryFileTree,
): NodeParents => ({
  foldersById: indexRehearsalLibraryFolders(tree.folders),
  parentByNodeId: new Map<string, string | null>([
    ...tree.folders.map(
      (folder) => [folder.id, folder.parentFolderId] as const,
    ),
    ...tree.fileLinks.map((link) => [link.id, link.parentFolderId] as const),
  ]),
});

/** Folder ids from a node's parent up to the root. */
export const getAncestorFolderIds = (
  nodeId: string,
  { foldersById, parentByNodeId }: NodeParents,
): string[] => {
  const parentId = parentByNodeId.get(nodeId) ?? null;

  if (parentId === null) {
    return [];
  }

  // The walk ends at the root; a node never counts as its own ancestor, even
  // in a damaged tree where its parents loop back to it.
  return getFolderAncestorPath(parentId, foldersById)
    .map(({ id }) => id)
    .filter((id) => id !== nodeId)
    .reverse();
};
