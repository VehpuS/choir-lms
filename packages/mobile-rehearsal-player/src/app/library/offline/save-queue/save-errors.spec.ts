import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { classifySaveError } from './save-errors.js';

const withStatus = (status: number) => {
  const error = new Error(`Request failed with ${status}.`) as Error & {
    status: number;
  };

  error.status = status;

  return error;
};

const named = (name: string) => {
  const error = new Error(name);

  error.name = name;

  return error;
};

describe('sorting a failed keep', () => {
  it('ignores a cancelled keep', () => {
    assert.deepEqual(classifySaveError(named('AbortError')), { kind: 'abort' });
  });

  it('stops the save when the device is full', () => {
    assert.deepEqual(classifySaveError(named('QuotaExceededError')), {
      kind: 'storage-full',
    });
  });

  it('asks for a new session on 401', () => {
    assert.equal(classifySaveError(withStatus(401)).kind, 'session');
  });

  it('gives up on a missing or forbidden file', () => {
    assert.deepEqual(
      [404, 403].map((status) => classifySaveError(withStatus(status))),
      [
        {
          kind: 'permanent',
          message: 'Request failed with 404.',
          reason: 'not-found',
        },
        {
          kind: 'permanent',
          message: 'Request failed with 403.',
          reason: 'no-access',
        },
      ],
    );
  });

  it('tries busy servers and timeouts again', () => {
    assert.deepEqual(
      [408, 429, 500, 503].map(
        (status) => classifySaveError(withStatus(status)).kind,
      ),
      ['retry', 'retry', 'retry', 'retry'],
    );
  });

  it('reads the status from an older message with no status field', () => {
    assert.equal(
      classifySaveError(new Error('Saved track download failed with 404.'))
        .kind,
      'permanent',
    );
    assert.equal(
      classifySaveError(new Error('Saved track download failed with 503.'))
        .kind,
      'retry',
    );
  });

  it('tries again when the network is unreachable', () => {
    assert.deepEqual(classifySaveError(new TypeError('Failed to fetch')), {
      isNetwork: true,
      kind: 'retry',
      message: 'Failed to fetch',
      reason: 'connection',
    });
  });

  it('gives up on anything else', () => {
    assert.deepEqual(classifySaveError('odd'), {
      kind: 'permanent',
      reason: 'other',
    });
    assert.equal(classifySaveError(new Error('Broken')).kind, 'permanent');
  });
});
