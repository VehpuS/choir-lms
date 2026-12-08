import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveBrowseLocation, DriveFolder } from '@org/google-drive';

import type { FolderBrowserEntry } from '../components/folder-browser/model/types';
import {
  classifyDriveFolderSourceFailure,
  createDriveFolderSource,
  type DriveFolderSourceClient,
  type DriveFolderSourceListing,
} from './drive-folder-source';

const TOKEN = 'token';
const signal = new AbortController().signal;

const driveFolder = (id: string, name: string): DriveFolder => ({
  id,
  name,
  rootKind: 'my-drive',
  shared: false,
});

const LISTINGS: Record<string, DriveFolderSourceListing<string>> = {
  choir: {
    folders: [driveFolder('spring', 'Spring')],
    items: [{ id: 'ave', item: 'ave.pdf', name: 'Ave verum.pdf' }],
  },
  root: { folders: [driveFolder('choir', 'Choir')], items: [] },
  spring: { folders: [], items: [] },
};

/**
 * A fake Drive client that records the locations it was asked for. Specs
 * check what the source sends to Drive, so a recording fake fits better than
 * a stub over `fetch`.
 */
const createFakeClient = () => {
  const browsed: DriveBrowseLocation[] = [];
  const searched: (DriveBrowseLocation | undefined)[] = [];
  const client: DriveFolderSourceClient<string> = {
    async browse({ location, onProgress }) {
      browsed.push(location);
      const listing = LISTINGS[location.id] ?? { folders: [], items: [] };

      onProgress?.({ folders: listing.folders.slice(0, 1), items: [] });

      return listing;
    },
    async createFolder({ name }) {
      return { id: `new-${name}`, name };
    },
    async search({ location }) {
      searched.push(location);

      return {
        folders: [],
        isIncomplete: location !== undefined,
        items: [
          {
            id: 'ave',
            item: 'ave.pdf',
            meta: ['Choir'],
            name: 'Ave verum.pdf',
          },
        ],
      };
    },
  };

  return { browsed, client, searched };
};

const names = (entries: readonly FolderBrowserEntry<unknown>[]) =>
  entries.map(({ kind, name }) => `${kind}:${name}`);

describe('createDriveFolderSource', () => {
  it('has My Drive and Shared with you as roots', () => {
    const { client } = createFakeClient();
    const source = createDriveFolderSource({ accessToken: TOKEN, client });

    assert.deepEqual(
      source.roots.map(({ id, name, rootId }) => [id, name, rootId]),
      [
        ['root', 'My Drive', 'root'],
        ['shared-with-me', 'Shared with you', 'shared-with-me'],
      ],
    );
  });

  it('lists a folder as folders then items, asking Drive for a folder under its root', async () => {
    const { browsed, client } = createFakeClient();
    const source = createDriveFolderSource({ accessToken: TOKEN, client });
    const progress: string[][] = [];

    const page = await source.list(
      { id: 'choir', name: 'Choir', rootId: 'root' },
      { onProgress: (entries) => progress.push(names(entries)), signal },
    );

    assert.deepEqual(names(page.entries), [
      'folder:Spring',
      'item:Ave verum.pdf',
    ]);
    assert.equal(page.nextToken, undefined);
    assert.deepEqual(progress, [['folder:Spring']]);
    assert.deepEqual(browsed, [
      { id: 'choir', kind: 'folder', name: 'Choir', rootKind: 'my-drive' },
    ]);
  });

  it('asks Drive for a root by its kind', async () => {
    const { browsed, client } = createFakeClient();
    const source = createDriveFolderSource({ accessToken: TOKEN, client });
    const [, shared] = source.roots;

    await source.list(shared ?? source.roots[0], { signal });

    assert.deepEqual(browsed[0], {
      id: 'shared-with-me',
      kind: 'root',
      name: 'Shared with you',
      rootKind: 'shared',
    });
  });

  it('fails as needing Drive access without a token', async () => {
    const { browsed, client } = createFakeClient();
    const source = createDriveFolderSource({ accessToken: undefined, client });

    const error = await source
      .list(source.roots[0], { signal })
      .catch((caught: unknown) => caught);

    assert.equal(source.classifyFailure(error), 'needs-drive-access');
    assert.deepEqual(browsed, []);
  });

  it('knows the path of folders it has listed its way into', async () => {
    const { client } = createFakeClient();
    const source = createDriveFolderSource({ accessToken: TOKEN, client });

    assert.deepEqual(await source.pathTo('spring'), []);
    await source.list(source.roots[0], { signal });
    await source.list(
      { id: 'choir', name: 'Choir', rootId: 'root' },
      { signal },
    );

    assert.deepEqual(
      (await source.pathTo('spring')).map(({ name }) => name),
      ['My Drive', 'Choir', 'Spring'],
    );
  });

  it('searches inside the shown folder, or all of Drive when widened', async () => {
    const { client, searched } = createFakeClient();
    const source = createDriveFolderSource({ accessToken: TOKEN, client });

    const scoped = await source.search?.(
      'ave',
      { id: 'choir', name: 'Choir', rootId: 'root' },
      signal,
    );
    const everywhere = await source.search?.('ave', 'everywhere', signal);

    assert.deepEqual(searched, [
      { id: 'choir', kind: 'folder', name: 'Choir', rootKind: 'my-drive' },
      undefined,
    ]);
    assert.deepEqual(scoped?.entries[0]?.meta, ['Choir']);
    assert.equal(scoped?.isIncomplete, true);
    assert.equal(everywhere?.isIncomplete, false);
    assert.deepEqual(await source.search?.('  ', 'everywhere', signal), {
      entries: [],
      isIncomplete: false,
    });
  });

  it('opens a search result at the path Drive gave it', async () => {
    const { client } = createFakeClient();
    const source = createDriveFolderSource({
      accessToken: TOKEN,
      client: {
        ...client,
        search: async () => ({
          folders: [
            {
              ...driveFolder('spring', 'Spring'),
              path: [{ id: 'choir', name: 'Choir' }],
            },
          ],
          items: [],
        }),
      },
    });

    await source.search?.('spr', 'everywhere', signal);

    assert.deepEqual(
      (await source.pathTo('spring')).map(({ name }) => name),
      ['My Drive', 'Choir', 'Spring'],
    );
  });

  it('creates a folder in the shown folder and learns its path', async () => {
    const { client } = createFakeClient();
    const source = createDriveFolderSource({ accessToken: TOKEN, client });

    const result = await source.createFolder?.(source.roots[0], ' Exports ');

    assert.deepEqual(result, {
      location: { id: 'new-Exports', name: 'Exports', rootId: 'root' },
      status: 'created',
    });
    assert.deepEqual(
      (await source.pathTo('new-Exports')).map(({ name }) => name),
      ['My Drive', 'Exports'],
    );
  });

  it('offers New folder in My Drive and shared folders, not at the shared root', () => {
    const { client } = createFakeClient();
    const source = createDriveFolderSource({ accessToken: TOKEN, client });
    const [myDrive, shared] = source.roots;

    assert.equal(source.canCreateFolderIn?.(myDrive), true);
    assert.equal(source.canCreateFolderIn?.(shared), false);
    assert.equal(
      source.canCreateFolderIn?.({
        id: 'team',
        name: 'Team',
        rootId: shared.id,
      }),
      true,
    );
  });

  it('reports a failed create as an issue', async () => {
    const { client } = createFakeClient();
    const source = createDriveFolderSource({
      accessToken: TOKEN,
      client: {
        ...client,
        createFolder: async () => {
          throw new Error('offline');
        },
      },
    });

    const result = await source.createFolder?.(source.roots[0], 'Exports');

    assert.equal(result?.status, 'failed');
  });

  it('offers no search or New folder when the client has none', () => {
    const source = createDriveFolderSource({
      accessToken: TOKEN,
      client: { browse: createFakeClient().client.browse },
    });

    assert.equal(source.search, undefined);
    assert.equal(source.createFolder, undefined);
  });
});

describe('classifyDriveFolderSourceFailure', () => {
  it('treats 401 and 403 as needing Drive access and the rest as unavailable', () => {
    assert.equal(
      classifyDriveFolderSourceFailure(new Error('Drive request failed: 403')),
      'needs-drive-access',
    );
    assert.equal(
      classifyDriveFolderSourceFailure(new Error('Network request failed')),
      'unavailable',
    );
    assert.equal(classifyDriveFolderSourceFailure('nope'), 'unavailable');
  });
});
