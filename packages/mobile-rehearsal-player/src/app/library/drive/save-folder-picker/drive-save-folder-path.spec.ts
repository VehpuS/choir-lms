import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { toDriveFolderBrowserPath } from './drive-save-folder-path';

describe('toDriveFolderBrowserPath', () => {
  it('puts the folder’s root in front of its stored path', () => {
    assert.deepEqual(
      toDriveFolderBrowserPath({
        path: [{ id: 'team', name: 'Team' }],
        rootKind: 'shared',
      }).map(({ name, rootId }) => [name, rootId]),
      [
        ['Shared with you', 'shared-with-me'],
        ['Team', 'shared-with-me'],
      ],
    );
  });
});
