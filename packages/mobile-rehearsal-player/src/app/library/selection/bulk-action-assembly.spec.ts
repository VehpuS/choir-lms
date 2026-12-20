import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { assembleBulkActions } from './bulk-action-assembly';
import { resolveBulkActions } from './bulk-action-resolution';

const resolved = resolveBulkActions({
  canQueue: true,
  effectivePlayableCount: 2,
  items: [{ entityId: 't1', key: 'a', kind: 'track' }],
  surface: 'tracks',
});

describe('assembleBulkActions', () => {
  it('leaves actions without a handler off the bar and keeps the resolved order', () => {
    const actions = assembleBulkActions({
      handlers: {
        'add-to-playlist': () => undefined,
        'play-next': () => undefined,
      },
      resolved,
    });

    assert.deepEqual(
      actions.map(({ id }) => id),
      ['play-next', 'add-to-playlist'],
    );
  });

  it('attaches Play while nothing is playing', () => {
    const actions = assembleBulkActions({
      handlers: {
        'add-to-playlist': () => undefined,
        'add-to-queue': () => undefined,
        play: () => undefined,
        'play-next': () => undefined,
      },
      resolved: resolveBulkActions({
        canQueue: false,
        effectivePlayableCount: 2,
        items: [{ entityId: 't1', key: 'a', kind: 'track' }],
        surface: 'tracks',
      }),
    });

    assert.deepEqual(
      actions.map(({ id, isDisabled }) => [id, isDisabled]),
      [
        ['play', false],
        ['add-to-playlist', false],
      ],
    );
  });

  it('carries the resolution reason when the selection cannot play', () => {
    const actions = assembleBulkActions({
      handlers: { 'play-next': () => undefined },
      resolved: resolveBulkActions({
        canQueue: true,
        effectivePlayableCount: 0,
        items: [{ folderId: 'f', key: 'f', kind: 'folder' }],
        surface: 'files',
      }),
    });

    assert.equal(actions[0].isDisabled, true);
    assert.equal(
      actions[0].disabledReason,
      'This selection has no tracks or loops to play.',
    );
  });
});
