import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MY_DRIVE_ROOT_LOCATION,
  type DriveSheetMusicListing,
} from '@org/google-drive';

import { createDriveSheetMusicClient } from './drive-sheet-music-client';

const LISTING: DriveSheetMusicListing = {
  files: [
    {
      format: 'pdf',
      id: 'ave',
      mimeType: 'application/pdf',
      name: 'Ave verum.pdf',
    },
  ],
  folders: [
    { id: 'choir', name: 'Choir', rootKind: 'my-drive', shared: false },
  ],
  isIncomplete: true,
};

// Fakes for the Drive calls: the specs check how a listing becomes picker rows.
describe('createDriveSheetMusicClient', () => {
  it('lists folders and score files, each file with its format', async () => {
    const client = createDriveSheetMusicClient({
      browse: async () => LISTING,
      search: async () => LISTING,
    });

    const listing = await client.browse({
      accessToken: 'token',
      location: MY_DRIVE_ROOT_LOCATION,
    });

    assert.deepEqual(listing.folders, LISTING.folders);
    assert.deepEqual(
      listing.items.map(({ id, meta, name }) => ({ id, meta, name })),
      [{ id: 'ave', meta: ['PDF'], name: 'Ave verum.pdf' }],
    );
  });

  it('searches by name and keeps whether the search was cut short', async () => {
    const queries: string[] = [];
    const client = createDriveSheetMusicClient({
      browse: async () => LISTING,
      search: async ({ query }) => {
        queries.push(query);
        return LISTING;
      },
    });

    const listing = await client.search?.({
      accessToken: 'token',
      query: 'ave',
    });

    assert.deepEqual(queries, ['ave']);
    assert.equal(listing?.isIncomplete, true);
    assert.equal(listing?.items[0]?.item.format, 'pdf');
  });
});
