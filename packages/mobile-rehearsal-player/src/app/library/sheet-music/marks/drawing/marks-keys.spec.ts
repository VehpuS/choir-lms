import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { marksKeyAction } from './marks-keys.js';

const keyOf = (
  key: string,
  held: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey', boolean>> = {},
) => ({ ctrlKey: false, key, metaKey: false, shiftKey: false, ...held });

describe('marksKeyAction', () => {
  it('undoes and redoes with or without a selection', () => {
    assert.deepEqual(
      marksKeyAction(keyOf('z', { ctrlKey: true }), {
        hasSelection: false,
        isSelecting: true,
      }),
      {
        kind: 'undo',
      },
    );
    assert.deepEqual(
      marksKeyAction(keyOf('Z', { metaKey: true, shiftKey: true }), {
        hasSelection: true,
        isSelecting: true,
      }),
      { kind: 'redo' },
    );
  });

  it('gives the arrows, Delete and Escape to a selected mark', () => {
    assert.deepEqual(
      marksKeyAction(keyOf('ArrowLeft'), {
        hasSelection: true,
        isSelecting: true,
      }),
      {
        by: { x: -2, y: 0 },
        kind: 'nudge',
      },
    );
    assert.deepEqual(
      marksKeyAction(keyOf('ArrowDown', { shiftKey: true }), {
        hasSelection: true,
        isSelecting: true,
      }),
      { by: { x: 0, y: 10 }, kind: 'nudge' },
    );
    assert.deepEqual(
      marksKeyAction(keyOf('Delete'), {
        hasSelection: true,
        isSelecting: true,
      }),
      {
        kind: 'remove',
      },
    );
    assert.deepEqual(
      marksKeyAction(keyOf('Escape'), {
        hasSelection: true,
        isSelecting: true,
      }),
      {
        kind: 'deselect',
      },
    );
  });

  it('leaves them to the page while nothing is selected', () => {
    assert.equal(
      marksKeyAction(keyOf('ArrowLeft'), {
        hasSelection: false,
        isSelecting: true,
      }),
      undefined,
    );
    assert.equal(
      marksKeyAction(keyOf('Escape'), {
        hasSelection: false,
        isSelecting: true,
      }),
      undefined,
    );
    assert.equal(
      marksKeyAction(keyOf('a'), { hasSelection: true, isSelecting: true }),
      undefined,
    );
  });

  it('selects all marks only while Select is in use', () => {
    const selectAll = (isSelecting: boolean) =>
      marksKeyAction(keyOf('a', { metaKey: true }), {
        hasSelection: false,
        isSelecting,
      });

    assert.deepEqual(selectAll(true), { kind: 'selectAll' });
    assert.equal(selectAll(false), undefined);
  });
});
