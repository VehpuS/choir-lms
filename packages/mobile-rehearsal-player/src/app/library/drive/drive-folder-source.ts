import {
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
  type DriveBrowseLocation,
  type DriveFolder,
} from '@org/google-drive';

import type { FolderBrowserLocation } from '../components/folder-browser/model/navigation';
import type {
  FolderBrowserEntry,
  FolderBrowserFailure,
  FolderBrowserSource,
} from '../components/folder-browser/model/types';

/** An item a Drive listing shows next to folders (a sheet music file, say). */
export type DriveFolderSourceItem<Item> = {
  id: string;
  item: Item;
  meta?: string[];
  name: string;
};

export type DriveFolderSourceListing<Item> = {
  folders: readonly DriveFolder[];
  /** Some folders could not be searched, so results may be missing. */
  isIncomplete?: boolean;
  items: readonly DriveFolderSourceItem<Item>[];
};

type DriveListingProgress<Item> = (
  listing: DriveFolderSourceListing<Item>,
) => void;

/**
 * The Drive calls a source makes, already narrowed to the files it lists.
 * Calls read every page of a folder and report the listing so far through
 * `onProgress`; specs swap in a fake.
 */
export type DriveFolderSourceClient<Item> = {
  browse(options: {
    accessToken: string;
    location: DriveBrowseLocation;
    onProgress?: DriveListingProgress<Item>;
    signal?: AbortSignal;
  }): Promise<DriveFolderSourceListing<Item>>;
  /** Finds or makes a folder by name in a parent; leave out for no `New folder`. */
  createFolder?(options: {
    accessToken: string;
    name: string;
    parent: DriveBrowseLocation;
  }): Promise<{ id: string; name: string }>;
  /** Searches inside a folder and its subfolders, or all of Drive without one. */
  search?(options: {
    accessToken: string;
    location?: DriveBrowseLocation;
    onProgress?: DriveListingProgress<Item>;
    query: string;
    signal?: AbortSignal;
  }): Promise<DriveFolderSourceListing<Item>>;
};

export type DriveFolderSourceOptions<Item> = {
  /** Without a token every call fails as needing Drive access. */
  accessToken: string | undefined;
  client: DriveFolderSourceClient<Item>;
};

const DRIVE_ROOTS: readonly DriveBrowseLocation[] = [
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
];
const UNAUTHORIZED_PATTERN = /\b(401|403)\b/;
const NO_ACCESS_MESSAGE = 'Drive access is needed (401).';
const CREATE_FOLDER_FAILED_TITLE = 'Could not create folder';
const CREATE_FOLDER_FAILED_MESSAGE =
  'Google Drive could not make the folder. Check your connection and try again.';

/** A 401 or 403 means the token lapsed or lacks a scope; anything else is a retry. */
export const classifyDriveFolderSourceFailure = (
  error: unknown,
): FolderBrowserFailure => {
  return error instanceof Error && UNAUTHORIZED_PATTERN.test(error.message)
    ? 'needs-drive-access'
    : 'unavailable';
};

const toBrowserLocation = (
  location: DriveBrowseLocation,
): FolderBrowserLocation => {
  const root = DRIVE_ROOTS.find(
    ({ rootKind }) => rootKind === location.rootKind,
  );

  return {
    id: location.id,
    name: location.name,
    rootId: root?.id ?? location.id,
  };
};

const toDriveLocation = (
  location: FolderBrowserLocation,
): DriveBrowseLocation => {
  const root =
    DRIVE_ROOTS.find(({ id }) => id === location.rootId) ??
    MY_DRIVE_ROOT_LOCATION;

  return {
    id: location.id,
    kind: location.id === root.id ? 'root' : 'folder',
    name: location.name,
    rootKind: root.rootKind,
  };
};

const toEntries = <Item>(
  listing: DriveFolderSourceListing<Item>,
): FolderBrowserEntry<Item>[] => [
  ...listing.folders.map(
    (folder): FolderBrowserEntry<Item> => ({
      id: folder.id,
      kind: 'folder',
      meta: folder.locationLabel ? [folder.locationLabel] : undefined,
      name: folder.name,
    }),
  ),
  ...listing.items.map(
    (entry): FolderBrowserEntry<Item> => ({ ...entry, kind: 'item' }),
  ),
];

/**
 * Google Drive as a folder browser source, with My Drive and Shared with you
 * as its roots. Drive calls read a whole folder, so `list` never returns a
 * next page and reports rows as they arrive instead. Drive has no cheap way to
 * walk up from a folder, so `pathTo` answers only for folders this source has
 * listed its way into; a remembered destination keeps its own path.
 */
export const createDriveFolderSource = <Item = never>(
  options: DriveFolderSourceOptions<Item>,
): FolderBrowserSource<Item> => {
  const { accessToken, client } = options;
  const [myDrive, shared] = DRIVE_ROOTS.map(toBrowserLocation) as [
    FolderBrowserLocation,
    FolderBrowserLocation,
  ];
  // A folder's path from its root, learned when its parent was listed.
  const knownPaths = new Map<string, FolderBrowserLocation[]>([
    [myDrive.id, [myDrive]],
    [shared.id, [shared]],
  ]);

  const requireToken = () => {
    if (!accessToken) {
      throw new Error(NO_ACCESS_MESSAGE);
    }

    return accessToken;
  };

  const learnPaths = (
    parent: FolderBrowserLocation,
    folders: readonly Pick<DriveFolder, 'id' | 'name'>[],
  ) => {
    const parentPath = knownPaths.get(parent.id) ?? [parent];

    for (const folder of folders) {
      knownPaths.set(folder.id, [
        ...parentPath,
        { id: folder.id, name: folder.name, rootId: parent.rootId },
      ]);
    }
  };

  // A search result that carries its path from its root (Drive folder
  // search does) opens where it lives, not below the folder searched.
  const learnResultPaths = (folders: readonly DriveFolder[]) => {
    for (const folder of folders) {
      if (!folder.path) {
        continue;
      }

      const root = folder.rootKind === 'shared' ? shared : myDrive;

      knownPaths.set(folder.id, [
        root,
        ...[...folder.path, folder].map(({ id, name }) => ({
          id,
          name,
          rootId: root.id,
        })),
      ]);
    }
  };

  const createFolder = client.createFolder;

  return {
    // Shared with you is a list of folders, not a place to make one.
    canCreateFolderIn: createFolder
      ? (folder) => folder.id !== shared.id
      : undefined,
    classifyFailure: classifyDriveFolderSourceFailure,
    createFolder: createFolder
      ? async (parent, name) => {
          const trimmedName = name.trim();

          try {
            const created = await createFolder({
              accessToken: requireToken(),
              name: trimmedName,
              parent: toDriveLocation(parent),
            });
            const location = {
              id: created.id,
              name: created.name,
              rootId: parent.rootId,
            };

            learnPaths(parent, [created]);

            return { location, status: 'created' };
          } catch {
            return {
              issue: {
                message: CREATE_FOLDER_FAILED_MESSAGE,
                title: CREATE_FOLDER_FAILED_TITLE,
              },
              status: 'failed',
            };
          }
        }
      : undefined,
    async list(folder, { onProgress, signal }) {
      const listing = await client.browse({
        accessToken: requireToken(),
        location: toDriveLocation(folder),
        onProgress: onProgress && ((partial) => onProgress(toEntries(partial))),
        signal,
      });

      learnPaths(folder, listing.folders);

      return { entries: toEntries(listing) };
    },
    async pathTo(folderId) {
      return knownPaths.get(folderId) ?? [];
    },
    roots: [myDrive, shared],
    search: client.search
      ? async (query, scope, signal, onProgress) => {
          const search = client.search;

          if (!search || !query.trim()) {
            return { entries: [], isIncomplete: false };
          }

          const listing = await search({
            accessToken: requireToken(),
            location:
              scope === 'everywhere' ? undefined : toDriveLocation(scope),
            onProgress:
              onProgress &&
              ((partial) => {
                learnResultPaths(partial.folders);
                onProgress(toEntries(partial));
              }),
            query,
            signal,
          });

          learnResultPaths(listing.folders);

          return {
            entries: toEntries(listing),
            isIncomplete: listing.isIncomplete ?? false,
          };
        }
      : undefined,
  };
};
