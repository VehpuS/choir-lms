import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  describeSingleKeepIssue,
  NOT_STORED_MESSAGE,
  SCORES_SKIPPED_MESSAGE,
  SESSION_ENDED_MESSAGE,
} from './single-keep-issue.js';
import type { SaveQueueSnapshot } from './save-queue-types.js';
import { IDLE_SAVE_QUEUE_SNAPSHOT } from './save-queue-types.js';

const ended = (overrides: Partial<SaveQueueSnapshot>): SaveQueueSnapshot => ({
  ...IDLE_SAVE_QUEUE_SNAPSHOT,
  status: 'finished',
  ...overrides,
});

describe('what one file’s keep reports', () => {
  it('says nothing for a kept file, unless its sheet music was skipped', () => {
    assert.equal(
      describeSingleKeepIssue(ended({}), 'a', { isKept: true }),
      null,
    );
    assert.equal(
      describeSingleKeepIssue(ended({ scoresSkippedFileIds: ['a'] }), 'a', {
        isKept: true,
      }),
      SCORES_SKIPPED_MESSAGE,
    );
  });

  it('names a failure of that file', () => {
    const snapshot = ended({
      failures: [
        { driveFileId: 'a', message: 'Gone', name: 'a', reason: 'not-found' },
        { driveFileId: 'b', name: 'b', reason: 'storage-full' },
      ],
    });

    assert.equal(
      describeSingleKeepIssue(snapshot, 'a', { isKept: false }),
      'Gone',
    );
    assert.equal(
      describeSingleKeepIssue(snapshot, 'b', { isKept: false }),
      NOT_STORED_MESSAGE,
    );
  });

  it('asks for a reconnect when the session ended, and says nothing for Stop', () => {
    assert.equal(
      describeSingleKeepIssue(
        ended({ status: 'stopped', stopReason: 'session' }),
        'a',
        {
          isKept: false,
        },
      ),
      SESSION_ENDED_MESSAGE,
    );
    assert.equal(
      describeSingleKeepIssue(
        ended({ status: 'stopped', stopReason: 'user' }),
        'a',
        {
          isKept: false,
        },
      ),
      null,
    );
  });
});
