import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  clearSaveJob,
  isSaveJobFree,
  readSaveJob,
  SAVE_JOB_KEY,
  SAVE_JOB_STALE_MS,
  type SaveJobRecord,
  writeSaveJob,
} from './save-job-record.js';

const memoryStorage = () => {
  const items = new Map<string, string>();

  return {
    getItem: (key: string) => items.get(key) ?? null,
    items,
    removeItem: (key: string) => {
      items.delete(key);
    },
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

const record: SaveJobRecord = {
  carried: {
    failures: [{ driveFileId: 'x', name: 'x.mp3', reason: 'no-access' }],
    kept: 2,
    keptBytes: 500,
    scoresSkippedFileIds: ['y'],
  },
  files: [{ driveFileId: 'a', name: 'a.mp3', sizeBytes: 10 }],
  heartbeatAt: 1000,
  isPausedByUser: true,
  ownerId: 'tab-1',
  version: 1,
};

describe('the unfinished save record', () => {
  it('reads back what was written, and nothing once cleared', () => {
    const storage = memoryStorage();

    writeSaveJob(storage, record);
    assert.deepEqual(readSaveJob(storage), record);
    clearSaveJob(storage);
    assert.equal(readSaveJob(storage), null);
  });

  it('ignores a record it cannot read, and bad entries in one it can', () => {
    const storage = memoryStorage();

    storage.items.set(SAVE_JOB_KEY, '{not json');
    assert.equal(readSaveJob(storage), null);
    storage.items.set(SAVE_JOB_KEY, JSON.stringify({ version: 2 }));
    assert.equal(readSaveJob(storage), null);
    storage.items.set(
      SAVE_JOB_KEY,
      JSON.stringify({
        carried: { failures: [{ reason: 'odd' }], kept: 'two' },
        files: [{ driveFileId: 'a', name: 'a.mp3' }, { name: 'no id' }],
        version: 1,
      }),
    );

    const read = readSaveJob(storage);

    assert.deepEqual(read?.files, [{ driveFileId: 'a', name: 'a.mp3' }]);
    assert.deepEqual(read?.carried, {
      failures: [],
      kept: 0,
      keptBytes: 0,
      scoresSkippedFileIds: [],
    });
    assert.equal(read?.isPausedByUser, false);
  });

  it('is free once its tab let go or went quiet', () => {
    assert.equal(isSaveJobFree(record, 'tab-2', 1000 + 1), false);
    assert.equal(isSaveJobFree(record, 'tab-1', 1000 + 1), true);
    assert.equal(
      isSaveJobFree(record, 'tab-2', 1000 + SAVE_JOB_STALE_MS),
      true,
    );
    assert.equal(
      isSaveJobFree({ ...record, heartbeatAt: 0 }, 'tab-2', 1),
      true,
    );
  });
});
