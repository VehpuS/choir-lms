import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LibraryFilesRow } from '../../saved-rehearsal-library/library-files-model';
import { resolveFilesRowMenuActions } from './files-row-actions';
import { createBaseOptions } from './files-row-actions-test-helpers';

const AT = '2027-01-01T10:00:00.000Z';
const ROW: LibraryFilesRow = {
  fileLink: {
    entityId: 'sm-1',
    entityKind: 'sheet-music',
    id: 'file-link:sheet-music:sm-1',
    parentFolderId: 'folder:library-root',
  },
  kind: 'sheet-music',
  label: 'Kyrie',
  sheetMusic: {
    id: 'sm-1',
    source: {
      id: 'sm-1',
      label: 'Kyrie',
      location: { kind: 'drive', fileId: 'score-1', name: 'Kyrie.pdf' },
      format: 'pdf',
      addedAt: AT,
    },
    createdAt: AT,
  },
  supportingLabel: 'Sheet music · PDF',
};

describe('resolveFilesRowMenuActions for saved sheet music', () => {
  it('offers rename, move, adding to tracks and remove, and nothing that plays', () => {
    const { calls, options } = createBaseOptions();
    const actions = resolveFilesRowMenuActions({ ...options, row: ROW });

    assert.deepEqual(
      actions.map(({ label }) => label),
      ['Rename', 'Move to folder', 'Add to tracks', 'Remove from library'],
    );

    actions.forEach(({ onPress }) => onPress());

    assert.deepEqual(calls.renames, ['sheet-music']);
    assert.deepEqual(calls.moves, ['sheet-music']);
    assert.deepEqual(calls.sheetMusicAttachments, ['sm-1']);
    assert.deepEqual(calls.sheetMusicRemovals, ['sm-1']);
  });

  it('offers a copy with marks where one can be made', () => {
    const copied: string[] = [];
    const { options } = createBaseOptions();
    const actions = resolveFilesRowMenuActions({
      ...options,
      onSaveSheetMusicCopy: ({ id }) => copied.push(id),
      row: ROW,
    });
    const action = actions.find(
      ({ label }) => label === 'Save a copy with marks',
    );

    action?.onPress();
    assert.deepEqual(copied, ['sm-1']);
  });

  it('waits while the library is being changed', () => {
    const { options } = createBaseOptions();

    assert.ok(
      resolveFilesRowMenuActions({
        ...options,
        isSavedLibraryMutating: true,
        row: ROW,
      }).every(({ disabled }) => disabled),
    );
  });
});
