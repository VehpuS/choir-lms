import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { planAudioStoreRepair } from './audio-store-repair.js';

const entry = (driveFileId: string, sizeBytes = 100) => ({
  driveFileId,
  sizeBytes,
  sourceVersion: 'v1',
  touchedAt: 0,
});

describe('planning the audio store repair', () => {
  it('leaves a consistent store alone', () => {
    assert.deepEqual(
      planAudioStoreRepair([entry('a'), entry('b')], ['a', 'b']),
      [],
    );
  });

  it('removes an entry whose bytes are missing and bytes with no entry', () => {
    assert.deepEqual(
      planAudioStoreRepair(
        [entry('kept-no-bytes'), entry('ok')],
        ['ok', 'bytes-no-entry'],
      ),
      ['bytes-no-entry', 'kept-no-bytes'],
    );
  });

  it('removes an entry that claims no bytes or cannot be read', () => {
    assert.deepEqual(
      planAudioStoreRepair(
        [
          entry('empty', 0),
          { driveFileId: 'no-version', sizeBytes: 10 },
          null,
          { sizeBytes: 5 },
        ],
        ['empty', 'no-version'],
      ),
      ['empty', 'no-version'],
    );
  });
});
