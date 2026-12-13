import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  folderPickerFlowReducer as reduce,
  INITIAL_FOLDER_PICKER_FLOW,
  isFolderPickerBusy,
  type FolderPickerFlowState,
} from './folder-picker-flow';

const CLASH = {
  message: 'An item named "Altos" already exists in the target folder.',
  title: 'Could not move',
};

describe('folderPickerFlowReducer', () => {
  it('is busy while committing and goes back to browsing when done', () => {
    const choosing = reduce(INITIAL_FOLDER_PICKER_FLOW, {
      type: 'choose-started',
    });

    assert.equal(isFolderPickerBusy(choosing), true);
    assert.deepEqual(
      reduce(choosing, { result: { status: 'done' }, type: 'choose-finished' }),
      INITIAL_FOLDER_PICKER_FLOW,
    );
  });

  it('shows a conflict with its recovery, and drops it on dismiss', () => {
    const recovery = {
      label: 'Use "Altos (2)"',
      run: async () => ({ status: 'done' as const }),
    };
    const issue = reduce(
      { kind: 'choosing' },
      {
        result: { issue: CLASH, recovery, status: 'issue' },
        type: 'choose-finished',
      },
    );

    assert.deepEqual(issue, { issue: CLASH, kind: 'issue', recovery });
    assert.deepEqual(
      reduce(issue, { type: 'dismissed' }),
      INITIAL_FOLDER_PICKER_FLOW,
    );
  });

  it('reads a commit that threw as a conflict with no recovery', () => {
    assert.deepEqual(
      reduce({ kind: 'choosing' }, { issue: CLASH, type: 'choose-failed' }),
      { issue: CLASH, kind: 'issue' },
    );
  });

  it('names, creates, and reports a clash with the name kept', () => {
    let state: FolderPickerFlowState = reduce(INITIAL_FOLDER_PICKER_FLOW, {
      type: 'new-folder-started',
    });

    assert.equal(
      reduce(state, { type: 'create-started' }),
      state,
      'a blank name does not create',
    );
    state = reduce(state, { name: 'Altos', type: 'name-changed' });
    state = reduce(state, { type: 'create-started' });
    assert.deepEqual(state, { kind: 'creating', name: 'Altos' });

    const clash = { ...CLASH, suggestedName: 'Altos Copy' };
    state = reduce(state, { issue: clash, type: 'create-failed' });
    assert.deepEqual(state, { issue: clash, kind: 'naming', name: 'Altos' });

    state = reduce(state, { name: 'Altos 2', type: 'name-changed' });
    assert.deepEqual(state, { kind: 'naming', name: 'Altos 2' });
  });

  it('closes the name card once the folder is made', () => {
    assert.deepEqual(
      reduce({ kind: 'creating', name: 'x' }, { type: 'create-finished' }),
      INITIAL_FOLDER_PICKER_FLOW,
    );
  });

  it('does not start a second commit or leave while one runs', () => {
    const choosing: FolderPickerFlowState = { kind: 'choosing' };

    assert.equal(reduce(choosing, { type: 'choose-started' }), choosing);
    assert.equal(reduce(choosing, { type: 'dismissed' }), choosing);
    assert.equal(reduce(choosing, { type: 'new-folder-started' }), choosing);
  });
});
