import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveAudioSource } from '@org/audio-library-models';

import type { SaveQueueSnapshot } from './save-queue-types.js';
import { startSourceSave, toOfflineBatchResult } from './source-save.js';

const source = (driveFileId: string) =>
  ({
    driveFileId,
    id: `source-${driveFileId}`,
    name: `${driveFileId}.mp3`,
    sizeBytes: 100,
  }) as DriveAudioSource;

describe('saving library files offline', () => {
  it('reads the token for every file, so a reconnect is used at once', async () => {
    const tokens = ['old', 'new'];
    const used: string[] = [];
    const { finished } = startSourceSave([source('a'), source('b')], {
      getAccessToken: () => tokens.shift(),
      isStored: () => false,
      keepSource: async (_source, token) => {
        used.push(token);

        return 'kept';
      },
    });

    assert.equal((await finished).files.kept, 2);
    assert.deepEqual(used.sort(), ['new', 'old']);
  });

  it('stops for a reconnect when there is no token', async () => {
    const { finished } = startSourceSave([source('a')], {
      getAccessToken: () => undefined,
      isStored: () => false,
      keepSource: async () => 'kept',
    });
    const last = await finished;

    assert.equal(last.stopReason, 'session');
    assert.deepEqual(toOfflineBatchResult(last), {
      failed: 1,
      firstError: 'Reconnect Google Drive and try again.',
      kept: 0,
      notStored: 0,
    });
  });

  it('marks stored files so they add no bytes', async () => {
    const { finished } = startSourceSave([source('a'), source('b')], {
      getAccessToken: () => 'token',
      isStored: (id) => id === 'a',
      keepSource: async () => 'kept',
    });

    assert.equal((await finished).bytes.total, 100);
  });
});

describe('the older one-line result', () => {
  it('counts kept, failed, not stored and skipped scores', () => {
    const snapshot: SaveQueueSnapshot = {
      bytes: { done: 0, total: 0, unknownSizeFiles: 0 },
      current: [],
      failures: [
        { driveFileId: 'x', message: 'Gone', name: 'x', reason: 'not-found' },
        { driveFileId: 'y', name: 'y', reason: 'storage-full' },
      ],
      files: { downloading: 0, failed: 2, kept: 3, scoresSkipped: 1, total: 6 },
      startedAt: 0,
      status: 'stopped',
      stopReason: 'storage-full',
    };

    assert.deepEqual(toOfflineBatchResult(snapshot), {
      failed: 2,
      firstError: 'Gone',
      kept: 3,
      notStored: 1,
      scoresSkipped: 1,
    });
  });
});
