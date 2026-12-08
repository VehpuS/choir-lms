import {
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
  type DriveBrowseLocation,
  type DriveFolder,
} from '@org/google-drive';

import type {
  FolderBrowserLocation,
  FolderBrowserNavigation,
  FolderBrowserNavigationAction,
} from '../components/folder-browser/model/navigation';

const DRIVE_ROOTS: readonly DriveBrowseLocation[] = [
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
];

const getDriveRoot = (rootKind: DriveBrowseLocation['rootKind']) =>
  rootKind === 'shared' ? SHARED_FOLDERS_ROOT_LOCATION : MY_DRIVE_ROOT_LOCATION;

/** A Drive location as the folder browser holds it, its root named by id. */
export const toDriveBrowserLocation = (
  location: Pick<DriveBrowseLocation, 'id' | 'name' | 'rootKind'>,
): FolderBrowserLocation => ({
  id: location.id,
  name: location.name,
  rootId: getDriveRoot(location.rootKind).id,
});

/** My Drive and Shared with you, in the order the root switcher shows them. */
export const DRIVE_BROWSER_ROOTS: readonly FolderBrowserLocation[] =
  DRIVE_ROOTS.map(toDriveBrowserLocation);

/** A folder browser location back as the Drive location the Drive calls take. */
export const toDriveBrowseLocation = (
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

/** The folders opened so far as Drive locations, the root first. */
export const toDriveNavigationStack = (
  navigation: FolderBrowserNavigation,
): DriveBrowseLocation[] => navigation.stack.map(toDriveBrowseLocation);

/**
 * A folder with a resolved path (a search result, `Show in Add`) as its full
 * path from its root. Drive paths may or may not end with the folder itself;
 * either way it appears once, last. The My Drive root is the root alone.
 */
export const getDriveFolderBrowserPath = (
  folder: Pick<DriveFolder, 'id' | 'name' | 'path' | 'rootKind'> & {
    path: NonNullable<DriveFolder['path']>;
  },
): FolderBrowserLocation[] => {
  const root = toDriveBrowserLocation(getDriveRoot(folder.rootKind));

  if (folder.id === root.id) {
    return [root];
  }

  return [
    root,
    ...[...folder.path.filter(({ id }) => id !== folder.id), folder].map(
      ({ id, name }) => ({ id, name, rootId: root.id }),
    ),
  ];
};

/**
 * How Add opens a Drive folder: at its own path when Drive resolved one, so a
 * search result opens where it lives; otherwise inside the folder shown.
 */
export const getDriveFolderOpenAction = (
  folder: DriveFolder,
): FolderBrowserNavigationAction => {
  const { path } = folder;

  return path
    ? { path: getDriveFolderBrowserPath({ ...folder, path }), type: 'open-at' }
    : { folder: { id: folder.id, name: folder.name }, type: 'open' };
};
