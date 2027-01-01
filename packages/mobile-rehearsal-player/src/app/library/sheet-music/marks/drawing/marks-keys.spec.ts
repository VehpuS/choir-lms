import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { marksKeyAction } from './marks-keys.js';

const keyOf = (
  key: string,
  held: Partial<Record<'ctrlKey' | 'metaKey' | 'shiftKey', boolean>> = {},
) => ({ ctrlKey: false, key, metaKey: false, shiftKey: false, ...held });

describe('marksKeyAction', () => {
  it('undoes and redoes with or without a selection', () => {
    assert.deepEqual(marksKeyAction(keyOf('z', { ctrlKey: true }), false), {
      kind: 'undo',
    });
    assert.deepEqual(
      marksKeyAction(keyOf('Z', { metaKey: true, shiftKey: true }), true),
      { kind: 'redo' },
    );
  });

  it('gives the arrows, Delete and Escape to a selected mark', () => {
    assert.deepEqual(marksKeyAction(keyOf('ArrowLeft'), true), {
      by: { x: -2, y: 0 },
      kind: 'nudge',
    });
    assert.deepEqual(
      marksKeyAction(keyOf('ArrowDown', { shiftKey: true }), true),
      { by: { x: 0, y: 10 }, kind: 'nudge' },
    );
    assert.deepEqual(marksKeyAction(keyOf('Delete'), true), {
      kind: 'remove',
    });
    assert.deepEqual(marksKeyAction(keyOf('Escape'), true), {
      kind: 'deselect',
    });
  });

  it('leaves them to the page while nothing is selected', () => {
    assert.equal(marksKeyAction(keyOf('ArrowLeft'), false), undefined);
    assert.equal(marksKeyAction(keyOf('Escape'), false), undefined);
    assert.equal(marksKeyAction(keyOf('a'), true), undefined);
  });
});
