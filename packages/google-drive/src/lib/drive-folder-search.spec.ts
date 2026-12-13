import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { searchDriveFolders } from './drive-folder-search.js';
import type { DriveFileMetadata } from './google-drive-core.js';

const ORIGINAL_FETCH = globalThis.fetch;
const FOLDER_MIME_TYPE = 'application/vnd.google-apps.folder';
const FILES_PATH = '/drive/v3/files';

const folder = (
  id: string,
  name: string,
  parents: string[] = ['root'],
): DriveFileMetadata => ({ id, mimeType: FOLDER_MIME_TYPE, name, parents });

afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
});

// Drive is stubbed at `fetch`, as in the other search specs: the search,
// subfolder walk and path lookups are all Drive requests.
describe('searchDriveFolders', () => {
  it('finds folders by name and gives each its path from its root', async () => {
    const queries: string[] = [];

    globalThis.fetch = async (input) => {
      const url = new URL(String(input));

      // A path lookup: `files/<id>`.
      if (url.pathname !== FILES_PATH) {
        return Response.json(folder('choir', 'Choir'));
      }

      queries.push(url.searchParams.get('q') ?? '');

      return Response.json({
        files: [folder('exports', 'Exports', ['choir'])],
      });
    };

    const listing = await searchDriveFolders({
      accessToken: 'token',
      query: 'exp',
    });

    assert.equal(queries.length, 1);
    assert.ok(queries[0]?.includes(`mimeType = '${FOLDER_MIME_TYPE}'`));
    assert.ok(queries[0]?.includes("name contains 'exp'"));
    assert.deepEqual(listing.folders, [
      {
        id: 'exports',
        locationLabel: 'My Drive / Choir',
        modifiedTime: undefined,
        name: 'Exports',
        path: [{ id: 'choir', name: 'Choir' }],
        rootKind: 'my-drive',
        shared: false,
      },
    ]);
  });

  it('searches a folder and every folder under it, and says when that was cut short', async () => {
    const searched: string[] = [];

    globalThis.fetch = async (input) => {
      const url = new URL(String(input));
      const query = url.searchParams.get('q') ?? '';

      if (url.pathname !== FILES_PATH) {
        return Response.json(folder(url.pathname.split('/').at(-1) ?? '', 'A'));
      }

      // The subfolder walk lists folders without a name clause.
      if (!query.includes('name contains')) {
        return query.includes("'folder-a' in parents")
          ? Response.json({ files: [folder('folder-b', 'B', ['folder-a'])] })
          : new Response('', { status: 500 });
      }

      searched.push(query);

      return Response.json({ files: [] });
    };

    const listing = await searchDriveFolders({
      accessToken: 'token',
      location: {
        id: 'folder-a',
        kind: 'folder',
        name: 'A',
        rootKind: 'my-drive',
      },
      query: 'spring',
    });

    assert.equal(searched.length, 2);
    assert.ok(searched[0]?.includes("'folder-a' in parents"));
    assert.ok(searched[1]?.includes("'folder-b' in parents"));
    assert.equal(listing.isIncomplete, true);
  });

  it('asks Drive nothing for an empty query', async () => {
    let calls = 0;

    globalThis.fetch = async () => {
      calls += 1;
      return Response.json({ files: [] });
    };

    assert.deepEqual(
      await searchDriveFolders({ accessToken: 'token', query: '  ' }),
      { folders: [] },
    );
    assert.equal(calls, 0);
  });
});
