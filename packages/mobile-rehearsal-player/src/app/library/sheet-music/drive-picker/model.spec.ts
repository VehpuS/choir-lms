import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDriveAddition } from './model';

describe('createDriveAddition', () => {
  it('adds the Drive file by id with its name as the label', () => {
    assert.deepEqual(
      createDriveAddition({
        format: 'musicxml',
        id: 'file-1',
        mimeType: 'application/octet-stream',
        name: 'Kyrie_alto.mxl',
      }),
      {
        format: 'musicxml',
        label: 'Kyrie alto',
        location: { fileId: 'file-1', kind: 'drive', name: 'Kyrie_alto.mxl' },
      },
    );
  });
});
