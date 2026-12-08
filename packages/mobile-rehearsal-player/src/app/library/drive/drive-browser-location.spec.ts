import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
  type DriveFolder,
} from '@org/google-drive';

import {
  createFolderBrowserNavigation,
  folderBrowserNavigationReducer,
} from '../components/folder-browser/model/navigation';
import {
  DRIVE_BROWSER_ROOTS,
  getDriveFolderOpenAction,
  toDriveNavigationStack,
} from './drive-browser-location';

const [MY_DRIVE, SHARED] = DRIVE_BROWSER_ROOTS;

const SEARCH_FOLDER: DriveFolder = {
  id: 'warmups',
  locationLabel: 'Shared with you / Choir / Autumn',
  name: 'Warmups',
  path: [
    { id: 'choir', name: 'Choir' },
    { id: 'autumn', name: 'Autumn' },
  ],
  rootKind: 'shared',
  shared: true,
};

const openFrom = (
  stack: Parameters<typeof createFolderBrowserNavigation>[0],
  folder: DriveFolder,
) =>
  toDriveNavigationStack(
    folderBrowserNavigationReducer(
      createFolderBrowserNavigation(stack),
      getDriveFolderOpenAction(folder),
    ),
  );

describe('Drive folder browser locations', () => {
  it('lists My Drive, then Shared with you, as the roots', () => {
    assert.deepEqual(
      DRIVE_BROWSER_ROOTS.map(({ name }) => name),
      [MY_DRIVE_ROOT_LOCATION.name, SHARED_FOLDERS_ROOT_LOCATION.name],
    );
  });

  it('opens a search result folder under every ancestor Drive resolved', () => {
    assert.deepEqual(
      openFrom(MY_DRIVE, SEARCH_FOLDER).map(({ id, kind, rootKind }) => ({
        id,
        kind,
        rootKind,
      })),
      [
        {
          id: SHARED_FOLDERS_ROOT_LOCATION.id,
          kind: 'root',
          rootKind: 'shared',
        },
        { id: 'choir', kind: 'folder', rootKind: 'shared' },
        { id: 'autumn', kind: 'folder', rootKind: 'shared' },
        { id: 'warmups', kind: 'folder', rootKind: 'shared' },
      ],
    );
  });

  it('lists the folder once when its path already ends with it', () => {
    const folder = {
      ...SEARCH_FOLDER,
      path: [...(SEARCH_FOLDER.path ?? []), { id: 'warmups', name: 'Warmups' }],
    };

    assert.deepEqual(
      openFrom(SHARED, folder).map(({ id }) => id),
      [SHARED_FOLDERS_ROOT_LOCATION.id, 'choir', 'autumn', 'warmups'],
    );
  });

  it('opens a folder with no resolved path inside the folder shown', () => {
    const navigation = folderBrowserNavigationReducer(
      createFolderBrowserNavigation(MY_DRIVE),
      { folder: { id: 'choir', name: 'Choir' }, type: 'open' },
    );
    const stack = toDriveNavigationStack(
      folderBrowserNavigationReducer(
        navigation,
        getDriveFolderOpenAction({
          id: 'warmups',
          name: 'Warmups',
          rootKind: 'my-drive',
          shared: false,
        }),
      ),
    );

    assert.deepEqual(
      stack.map(({ id }) => id),
      [MY_DRIVE_ROOT_LOCATION.id, 'choir', 'warmups'],
    );
  });

  it('opens the My Drive root as the root level, not as a folder inside it', () => {
    assert.deepEqual(
      openFrom(SHARED, {
        id: MY_DRIVE_ROOT_LOCATION.id,
        name: MY_DRIVE_ROOT_LOCATION.name,
        path: [],
        rootKind: 'my-drive',
        shared: false,
      }),
      [MY_DRIVE_ROOT_LOCATION],
    );
  });
});
