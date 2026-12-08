import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MY_DRIVE_ROOT_LOCATION,
  type DriveFolder,
  type DriveSheetMusicListing,
} from '@org/google-drive';

import { createDriveSaveFolderClient } from './drive-save-folder-client';

const folder = (id: string, name: string): DriveFolder => ({
  id,
  name,
  rootKind: 'my-drive',
  shared: false,
});

const LISTING: DriveSheetMusicListing = {
  files: [
    {
      id: 'ave',
      mimeType: 'application/pdf',
      name: 'Ave.pdf',
    } as DriveSheetMusicListing['files'][number],
  ],
  folders: [folder('choir', 'Choir')],
};

// Fakes for the two Drive calls: the specs check what the client asks for and
// what it keeps, which a `fetch` stub would only show indirectly.
describe('createDriveSaveFolderClient', () => {
  it('lists folders only, as they arrive and at the end', async () => {
    const partials: string[][] = [];
    const client = createDriveSaveFolderClient({
      browse: async ({ onProgress }) => {
        onProgress?.(LISTING);
        return LISTING;
      },
      ensureFolder: async () => ({ status: 'aborted' }),
      searchFolders: async () => ({ folders: [] }),
    });

    const listing = await client.browse({
      accessToken: 'token',
      location: MY_DRIVE_ROOT_LOCATION,
      onProgress: (partial) =>
        partials.push(partial.folders.map(({ name }) => name)),
    });

    assert.deepEqual(listing, { folders: LISTING.folders, items: [] });
    assert.deepEqual(partials, [['Choir']]);
  });

  it('searches folders only, inside the folder shown or everywhere', async () => {
    const scopes: (string | undefined)[] = [];
    const client = createDriveSaveFolderClient({
      browse: async () => LISTING,
      ensureFolder: async () => ({ status: 'aborted' }),
      searchFolders: async ({ location }) => {
        scopes.push(location?.id);
        return { folders: [folder('spring', 'Spring')], isIncomplete: true };
      },
    });

    const listing = await client.search?.({
      accessToken: 'token',
      location: MY_DRIVE_ROOT_LOCATION,
      query: 'spr',
    });

    assert.deepEqual(listing, {
      folders: [folder('spring', 'Spring')],
      isIncomplete: true,
      items: [],
    });
    assert.deepEqual(scopes, [MY_DRIVE_ROOT_LOCATION.id]);
  });

  it('finds or makes a folder in the folder shown', async () => {
    const asked: (string | undefined)[] = [];
    const client = createDriveSaveFolderClient({
      browse: async () => LISTING,
      ensureFolder: async ({ name, parentId }) => {
        asked.push(parentId);
        return {
          created: true,
          folder: { id: 'new', name },
          status: 'ready',
        };
      },
      searchFolders: async () => ({ folders: [] }),
    });

    const created = await client.createFolder?.({
      accessToken: 'token',
      name: 'Exports',
      parent: MY_DRIVE_ROOT_LOCATION,
    });

    assert.deepEqual(created, { id: 'new', name: 'Exports' });
    assert.deepEqual(asked, [MY_DRIVE_ROOT_LOCATION.id]);
  });

  it('throws when Drive cannot make the folder, so the picker shows an issue', async () => {
    const client = createDriveSaveFolderClient({
      browse: async () => LISTING,
      ensureFolder: async () => ({ reason: 'offline', status: 'failed' }),
      searchFolders: async () => ({ folders: [] }),
    });

    await assert.rejects(
      client.createFolder?.({
        accessToken: 'token',
        name: 'Exports',
        parent: MY_DRIVE_ROOT_LOCATION,
      }) ?? Promise.resolve(),
      /offline/,
    );
  });
});
