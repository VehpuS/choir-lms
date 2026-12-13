import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { planPartialStoreRepair } from './partial-store-repair.js';

const record = (driveFileId: string, partCount: number) => ({
  driveFileId,
  partCount,
  receivedBytes: partCount * 4,
  version: 'v1',
});

describe('planning the part-way store repair', () => {
  it('leaves complete files alone', () => {
    assert.deepEqual(planPartialStoreRepair([record('a', 2)], ['a:0', 'a:1']), {
      files: [],
      parts: [],
    });
  });

  it('removes a file missing a part, along with the parts it had', () => {
    assert.deepEqual(
      planPartialStoreRepair(
        [record('a', 3), record('b', 1)],
        ['a:0', 'a:2', 'b:0'],
      ),
      { files: ['a'], parts: ['a:0', 'a:2'] },
    );
  });

  it('removes parts no file owns and records that cannot be read', () => {
    assert.deepEqual(
      planPartialStoreRepair(
        [{ driveFileId: 'c', partCount: 0 }, null],
        ['c:0', 'gone:0'],
      ),
      { files: ['c'], parts: ['c:0', 'gone:0'] },
    );
  });
});
