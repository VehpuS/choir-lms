import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
} from '@org/google-drive';

import type { FolderBrowserLocation } from './navigation';
import {
  LEGACY_DRIVE_FOLDER_KEYS,
  MAX_RECENT_DESTINATIONS,
  addRecentDestination,
  getRecentDestinationsKey,
  parseRecentDestinations,
  persistRecentDestinations,
  pruneRecentDestinations,
  rememberRecentDestination,
  restoreRecentDestinations,
  type RecentDestination,
} from './recent-destinations-store';

const FILES: FolderBrowserLocation = {
  id: 'files',
  name: 'Files',
  rootId: 'files',
};

const destination = (...ids: string[]): RecentDestination => ({
  path: [
    FILES,
    ...ids.map((id) => ({ id, name: `${id} name`, rootId: 'files' })),
  ],
});

const folderIds = (destinations: readonly RecentDestination[]) =>
  destinations.map(({ path }) => path[path.length - 1].id);

// An in-memory stand-in for AsyncStorage, so each test starts empty.
const createMemoryStorage = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial));

  return {
    getItem: async (key: string) => values.get(key) ?? null,
    removeItem: async (key: string) => {
      values.delete(key);
    },
    setItem: async (key: string, value: string) => {
      values.set(key, value);
    },
    values,
  };
};

describe('addRecentDestination', () => {
  it('puts the newest destination first', () => {
    const list = addRecentDestination(
      [destination('spring')],
      destination('archive'),
    );

    assert.deepEqual(folderIds(list), ['archive', 'spring']);
  });

  it('moves a folder chosen again to the front instead of repeating it', () => {
    const list = addRecentDestination(
      [destination('archive'), destination('spring')],
      destination('spring'),
    );

    assert.deepEqual(folderIds(list), ['spring', 'archive']);
  });

  it('keeps at most five', () => {
    const list = ['a', 'b', 'c', 'd', 'e', 'f'].reduce<RecentDestination[]>(
      (current, id) => addRecentDestination(current, destination(id)),
      [],
    );

    assert.equal(list.length, MAX_RECENT_DESTINATIONS);
    assert.deepEqual(folderIds(list), ['f', 'e', 'd', 'c', 'b']);
  });
});

describe('pruneRecentDestinations', () => {
  it('drops destinations whose folder no longer exists', () => {
    const list = [
      destination('spring'),
      destination('gone'),
      destination('archive'),
    ];

    assert.deepEqual(
      folderIds(pruneRecentDestinations(list, (id) => id !== 'gone')),
      ['spring', 'archive'],
    );
  });
});

describe('parseRecentDestinations', () => {
  it('keeps readable entries and drops ones with a bad path segment', () => {
    const parsed = parseRecentDestinations([
      destination('spring'),
      { path: [FILES, { id: 'broken' }] },
      { path: [] },
      'nonsense',
    ]);

    assert.deepEqual(folderIds(parsed), ['spring']);
  });

  it('reads anything but a list as empty', () => {
    assert.deepEqual(parseRecentDestinations({ path: [] }), []);
  });
});

describe('restoreRecentDestinations and rememberRecentDestination', () => {
  it('remembers per purpose, so Drive saves and library moves stay apart', async () => {
    const storage = createMemoryStorage();

    await rememberRecentDestination(
      'library-move',
      destination('spring'),
      storage,
    );

    assert.deepEqual(
      folderIds(await restoreRecentDestinations('library-move', storage)),
      ['spring'],
    );
    assert.deepEqual(
      await restoreRecentDestinations('library-import', storage),
      [],
    );
  });

  it('saves a pruned list for later visits', async () => {
    const storage = createMemoryStorage();

    await persistRecentDestinations(
      'library-move',
      [destination('archive')],
      storage,
    );

    assert.deepEqual(
      folderIds(await restoreRecentDestinations('library-move', storage)),
      ['archive'],
    );
  });

  it('reads unreadable storage as empty and never throws', async () => {
    const failing = {
      getItem: async () => {
        throw new Error('unavailable');
      },
      removeItem: async () => undefined,
      setItem: async () => {
        throw new Error('unavailable');
      },
    };

    assert.deepEqual(
      await restoreRecentDestinations('library-move', failing),
      [],
    );
    await assert.doesNotReject(
      rememberRecentDestination('library-move', destination('a'), failing),
    );
    assert.deepEqual(
      await restoreRecentDestinations(
        'library-move',
        createMemoryStorage({
          [getRecentDestinationsKey('library-move')]: 'not json',
        }),
      ),
      [],
    );
  });
});

describe('legacy Drive folder migration', () => {
  const legacyKey = LEGACY_DRIVE_FOLDER_KEYS['drive-save'] ?? '';

  it('carries the old remembered folder over once, with its root in front', async () => {
    const storage = createMemoryStorage({
      [legacyKey]: JSON.stringify({
        path: [{ id: 'scores', name: 'Scores' }],
        rootKind: 'shared',
      }),
    });

    const restored = await restoreRecentDestinations('drive-save', storage);

    assert.deepEqual(restored, [
      {
        path: [
          {
            id: SHARED_FOLDERS_ROOT_LOCATION.id,
            name: SHARED_FOLDERS_ROOT_LOCATION.name,
            rootId: SHARED_FOLDERS_ROOT_LOCATION.id,
          },
          {
            id: 'scores',
            name: 'Scores',
            rootId: SHARED_FOLDERS_ROOT_LOCATION.id,
          },
        ],
      },
    ]);
    assert.equal(storage.values.has(legacyKey), false);
    assert.equal(
      storage.values.has(getRecentDestinationsKey('drive-save')),
      true,
    );
  });

  it('migrates a remembered root as the root alone', async () => {
    const storage = createMemoryStorage({
      [legacyKey]: JSON.stringify({ path: [], rootKind: 'my-drive' }),
    });

    const [restored] = await restoreRecentDestinations('drive-save', storage);

    assert.deepEqual(
      restored?.path.map(({ id }) => id),
      [MY_DRIVE_ROOT_LOCATION.id],
    );
  });

  it('keeps exports apart from sheet music saves', async () => {
    const exportKey = LEGACY_DRIVE_FOLDER_KEYS['drive-export'] ?? '';
    const storage = createMemoryStorage({
      [exportKey]: JSON.stringify({
        path: [{ id: 'recordings', name: 'Recordings' }],
        rootKind: 'my-drive',
      }),
    });

    assert.deepEqual(
      await restoreRecentDestinations('drive-save', storage),
      [],
    );
    assert.deepEqual(
      folderIds(await restoreRecentDestinations('drive-export', storage)),
      ['recordings'],
    );
  });

  it('drops an unreadable old folder', async () => {
    const storage = createMemoryStorage({
      [legacyKey]: JSON.stringify({
        path: [{ id: 'a' }],
        rootKind: 'my-drive',
      }),
    });

    assert.deepEqual(
      await restoreRecentDestinations('drive-save', storage),
      [],
    );
    assert.equal(storage.values.has(legacyKey), false);
  });
});
