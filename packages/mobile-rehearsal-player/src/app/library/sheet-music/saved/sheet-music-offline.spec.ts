import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LibrarySheetMusic } from '@org/audio-library-models';

import { runSheetMusicOfflineRequest } from './sheet-music-offline';

const sheetMusic: LibrarySheetMusic = {
  id: 'sm-1',
  source: {
    id: 'sm-1',
    label: 'Kyrie',
    location: { kind: 'drive', fileId: 'f-1', name: 'Kyrie.pdf' },
    format: 'pdf',
    addedAt: '2027-01-01T10:00:00.000Z',
  },
  createdAt: '2027-01-01T10:00:00.000Z',
};

const run = async (options: {
  accessToken?: string;
  isSaved?: () => boolean;
  keep?: () => Promise<boolean>;
  kind?: 'keep-offline' | 'remove-offline';
}) => {
  const notes: string[] = [];
  const removed: string[] = [];

  await runSheetMusicOfflineRequest(
    {
      kind: options.kind ?? 'keep-offline',
      onNote: ({ message }) => notes.push(message),
      sheetMusic,
    },
    options.accessToken,
    {
      isSaved: options.isSaved ?? (() => true),
      keep: options.keep ?? (async () => true),
      remove: async (id) => void removed.push(id),
    },
  );

  return { notes, removed };
};

describe('runSheetMusicOfflineRequest', () => {
  it('says nothing when the score is kept', async () => {
    assert.deepEqual(await run({ accessToken: 'token' }), {
      notes: [],
      removed: [],
    });
  });

  it('says nothing when clearing the offline files stopped it', async () => {
    const { notes } = await run({
      accessToken: 'token',
      keep: () =>
        Promise.reject(
          Object.assign(new Error('stop'), { name: 'AbortError' }),
        ),
    });

    assert.deepEqual(notes, []);
  });

  it('lets go of a score that was removed while it downloaded', async () => {
    let isSaved = true;
    const { removed } = await run({
      accessToken: 'token',
      isSaved: () => isSaved,
      keep: async () => {
        isSaved = false;

        return true;
      },
    });

    assert.deepEqual(removed, ['sm-1']);
  });

  it('says why a score could not be kept', async () => {
    assert.deepEqual((await run({})).notes, [
      'Reconnect Google Drive and try again.',
    ]);
    assert.deepEqual(
      (await run({ accessToken: 't', keep: async () => false })).notes,
      ['This device has no room to keep Kyrie.'],
    );
    assert.deepEqual(
      (
        await run({
          accessToken: 't',
          keep: async () => {
            throw new Error('network');
          },
        })
      ).notes,
      ['Kyrie could not be downloaded. Try again.'],
    );
  });

  it('removes without a Drive session', async () => {
    assert.deepEqual((await run({ kind: 'remove-offline' })).removed, ['sm-1']);
  });
});
