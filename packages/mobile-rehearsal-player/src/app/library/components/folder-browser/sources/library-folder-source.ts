import {
  getFolderAncestorPath,
  indexRehearsalLibraryFolders,
  type RehearsalLibraryFileTree,
  type RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

import type { FolderBrowserLocation } from '../model/navigation';
import type {
  FolderBrowserCreateFolderResult,
  FolderBrowserEntry,
  FolderBrowserSource,
} from '../model/types';

/** An item the caller lists in a library folder (a Files row, say). */
export type LibraryFolderSourceItem<Item> = {
  id: string;
  item: Item;
  meta?: string[];
  name: string;
};

/** What the Files operations report for a create (`createFolder` in `library-files-operations`). */
export type LibraryCreateFolderOutcome = {
  createdFolderId?: string;
  didComplete: boolean;
  issue: {
    message: string;
    recovery?: { suggestedName: string };
    title: string;
  } | null;
};

export type LibraryFolderSourceOptions<Item> = {
  /** Creates a folder; leave out for a browser with no `New folder`. */
  createFolder?: (
    parentFolderId: string,
    name: string,
  ) => Promise<LibraryCreateFolderOutcome>;
  /** The items a folder lists, in the caller's order; folders only without it. */
  listItems?: (folderId: string) => readonly LibraryFolderSourceItem<Item>[];
  tree: RehearsalLibraryFileTree;
};

const PATH_SEPARATOR = ' / ';
const FOLDER_NOT_FOUND = 'This folder is no longer in the library.';

const compareByName = (
  first: RehearsalLibraryFolderNode,
  second: RehearsalLibraryFolderNode,
) => first.name.localeCompare(second.name);

const matchesQuery = (name: string, normalizedQuery: string) =>
  name.toLocaleLowerCase().includes(normalizedQuery);

/**
 * The library tree as a folder browser source. It answers from the tree in
 * memory, so listing never pages or fails unless a folder was removed; the
 * caller rebuilds the source when the tree changes.
 */
export const createLibraryFolderSource = <Item = never>(
  options: LibraryFolderSourceOptions<Item>,
): FolderBrowserSource<Item> => {
  const { tree } = options;
  const foldersById = indexRehearsalLibraryFolders(tree.folders);
  const rootFolder = foldersById.get(tree.rootFolderId);
  const root: FolderBrowserLocation = {
    id: tree.rootFolderId,
    name: rootFolder?.name ?? 'Library',
    rootId: tree.rootFolderId,
  };

  const toLocation = (folder: RehearsalLibraryFolderNode) => ({
    id: folder.id,
    name: folder.name,
    rootId: root.id,
  });

  const subfolders = (folderId: string) =>
    tree.folders
      .filter((folder) => folder.parentFolderId === folderId)
      .sort(compareByName);

  const itemEntries = (
    folderId: string,
    meta?: string[],
  ): FolderBrowserEntry<Item>[] =>
    (options.listItems?.(folderId) ?? []).map((entry) => ({
      ...entry,
      kind: 'item',
      meta: meta ?? entry.meta,
    }));

  // A result's meta line is its folder's path, so two `Altos` read apart.
  const parentPathLabel = (folderId: string) =>
    getFolderAncestorPath(folderId, foldersById)
      .map(({ name }) => name)
      .join(PATH_SEPARATOR);

  const isInScope = (
    folder: RehearsalLibraryFolderNode,
    scopeId: string | null,
  ) =>
    folder.id !== root.id &&
    (scopeId === null ||
      getFolderAncestorPath(folder.id, foldersById).some(
        ({ id }) => id === scopeId && id !== folder.id,
      ));

  const createFolder = options.createFolder;

  return {
    classifyFailure: () => 'unavailable',
    createFolder: createFolder
      ? async (parent, name): Promise<FolderBrowserCreateFolderResult> => {
          const outcome = await createFolder(parent.id, name);

          if (outcome.didComplete && outcome.createdFolderId) {
            return {
              location: {
                id: outcome.createdFolderId,
                name: name.trim(),
                rootId: root.id,
              },
              status: 'created',
            };
          }

          return {
            issue: {
              message: outcome.issue?.message ?? 'The folder was not created.',
              suggestedName: outcome.issue?.recovery?.suggestedName,
              title: outcome.issue?.title ?? 'Could not create folder',
            },
            status: 'failed',
          };
        }
      : undefined,
    async list(folder) {
      if (!foldersById.has(folder.id)) {
        throw new Error(FOLDER_NOT_FOUND);
      }

      return {
        entries: [
          ...subfolders(folder.id).map(
            (child): FolderBrowserEntry<Item> => ({
              id: child.id,
              kind: 'folder',
              name: child.name,
            }),
          ),
          ...itemEntries(folder.id),
        ],
      };
    },
    async pathTo(folderId) {
      return getFolderAncestorPath(folderId, foldersById).map(toLocation);
    },
    roots: [root],
    async search(query, scope) {
      const normalizedQuery = query.trim().toLocaleLowerCase();

      if (!normalizedQuery) {
        return { entries: [], isIncomplete: false };
      }

      const scopeId = scope === 'everywhere' ? null : scope.id;
      const folders = tree.folders
        .filter((folder) => isInScope(folder, scopeId))
        .sort(compareByName);
      const searchedFolderIds = [
        scopeId ?? root.id,
        ...folders.map(({ id }) => id),
      ];
      const matchingFolders = folders
        .filter((folder) => matchesQuery(folder.name, normalizedQuery))
        .map(
          (folder): FolderBrowserEntry<Item> => ({
            id: folder.id,
            kind: 'folder',
            meta: folder.parentFolderId
              ? [parentPathLabel(folder.parentFolderId)]
              : undefined,
            name: folder.name,
          }),
        );
      const matchingItems = searchedFolderIds.flatMap((folderId) =>
        itemEntries(folderId, [parentPathLabel(folderId)]).filter((entry) =>
          matchesQuery(entry.name, normalizedQuery),
        ),
      );

      return {
        entries: [...matchingFolders, ...matchingItems],
        isIncomplete: false,
      };
    },
  };
};
