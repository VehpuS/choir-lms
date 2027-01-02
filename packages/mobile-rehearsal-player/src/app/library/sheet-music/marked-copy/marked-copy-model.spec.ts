import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { ScorePart } from '@org/audio-library-models';

import { describeCopy, markedCopyName } from './marked-copy-model';

const part = (index: number, name: string): ScorePart =>
  ({ id: `P${index}`, index, name }) as ScorePart;
const PARTS = [part(0, 'Soprano'), part(1, 'Alto')];

describe('markedCopyName', () => {
  it('names the file after the score, without its old extension', () => {
    assert.equal(markedCopyName('Kyrie', 'pdf'), 'Kyrie with marks.pdf');
    assert.equal(markedCopyName('Kyrie.mxl', 'png'), 'Kyrie with marks.png');
    assert.equal(markedCopyName('Op. 5', 'pdf'), 'Op. 5 with marks.pdf');
    assert.equal(markedCopyName('a/b: c', 'pdf'), 'a-b- c with marks.pdf');
    assert.equal(markedCopyName(' ', 'pdf'), 'Sheet music with marks.pdf');
  });
});

describe('describeCopy', () => {
  it('says which parts are in it', () => {
    assert.match(describeCopy(null), /own pages/);
    assert.match(
      describeCopy({ parts: PARTS, resolved: { visible: PARTS } }),
      /All parts/,
    );
    assert.match(
      describeCopy({ parts: PARTS, resolved: { visible: [PARTS[1]] } }),
      /Only the parts shown now: Alto\./,
    );
  });
});
