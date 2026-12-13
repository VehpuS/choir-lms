import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  resolveBottomSheetSizeStyle,
  TALL_SHEET_TOP_GAP,
} from './bottom-sheet-surface-model';

describe('resolveBottomSheetSizeStyle', () => {
  it('leaves a content-sized sheet to its content', () => {
    assert.equal(resolveBottomSheetSizeStyle('content', false), null);
  });

  it('fills a tall sheet to a fixed gap below the top', () => {
    assert.deepEqual(resolveBottomSheetSizeStyle('tall', false), {
      flex: 1,
      marginTop: TALL_SHEET_TOP_GAP,
    });
  });

  it('adds nothing to a side sheet, which is already full height', () => {
    assert.equal(resolveBottomSheetSizeStyle('tall', true), null);
  });
});
