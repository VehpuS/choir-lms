import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { uniqueSourcesByFile } from './offline-batch.js';

describe('the files a batch covers', () => {
  it('lists each file once, so loops of one track count once', () => {
    const sources = [
      { driveFileId: 'f1', id: 'a' },
      { driveFileId: 'f1', id: 'b' },
      { driveFileId: 'f2', id: 'c' },
    ];

    assert.deepEqual(
      uniqueSourcesByFile(sources).map(({ id }) => id),
      ['a', 'c'],
    );
  });
});
