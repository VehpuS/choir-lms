import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';
import { createShowSourceInAddFrom } from './show-source-in-add-from';

const SOURCE = { id: 'source-alto' } as DriveLibrarySource;

const createHarness = () => {
  const events: string[] = [];
  const showSourceInAddFrom = createShowSourceInAddFrom({
    clearPendingFolderId: () => {
      events.push('clear');
    },
    showSourceInAdd: (source) => {
      events.push(`show:${source.id}`);
    },
    stageFolder: (folderId) => {
      events.push(`stage:${folderId}`);
    },
  });

  return { events, showSourceInAddFrom };
};

describe('createShowSourceInAddFrom', () => {
  it('stages the Files folder before switching to Add', () => {
    const { events, showSourceInAddFrom } = createHarness();

    showSourceInAddFrom(SOURCE, 'folder-spring');

    assert.deepEqual(events, ['stage:folder-spring', 'show:source-alto']);
  });

  it('clears a folder left by an earlier trip when chosen outside Files', () => {
    const { events, showSourceInAddFrom } = createHarness();

    showSourceInAddFrom(SOURCE);

    assert.deepEqual(events, ['clear', 'show:source-alto']);
  });

  it('treats a missing folder like no folder', () => {
    const { events, showSourceInAddFrom } = createHarness();

    showSourceInAddFrom(SOURCE, null);

    assert.deepEqual(events, ['clear', 'show:source-alto']);
  });
});
