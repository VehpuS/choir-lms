import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getRecordingRowQueueActions } from './recording-row-queue-actions.js';

describe('getRecordingRowQueueActions', () => {
  it('offers Play next and Add to queue while something is playing', () => {
    assert.deepEqual(
      getRecordingRowQueueActions(true).map((action) => action.label),
      ['Play next', 'Add to queue'],
    );
  });

  it('leaves them out while nothing is playing', () => {
    assert.deepEqual(getRecordingRowQueueActions(false), []);
  });

  it('leaves them out where the list cannot queue', () => {
    assert.deepEqual(getRecordingRowQueueActions(undefined), []);
  });
});
