import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildCommentMark,
  buildLineMark,
  buildStrokeMark,
  buildSymbolMark,
  buildTextMark,
} from '../marks/mark-test-fixtures';
import { createFakeCanvas } from './copy-test-helpers';
import type { CopyRegion, MarkCut } from './copy-types';
import { paintMarks } from './paint-marks';

const regionWith = (cut: MarkCut | null): CopyRegion => ({
  places: {
    toPixel: (_anchor, [x, y]) => ({ x: x * 100, y: y * 100 }),
    unitOf: () => 2,
  },
  shareOf: () => cut,
});
const paint = (
  marks: Parameters<typeof paintMarks>[0]['marks'],
  options: { cut?: MarkCut | null; numbers?: [string, number][] } = {},
) => {
  const { calls, context } = createFakeCanvas();

  paintMarks({
    context,
    createPath: (path) => ({ path }),
    marks,
    numbers: new Map(options.numbers ?? []),
    region: regionWith(options.cut === undefined ? {} : options.cut),
    size: { height: 800, width: 400 },
  });

  return calls;
};

describe('paintMarks', () => {
  it('draws every kind but an unnumbered comment, highlights first', () => {
    const calls = paint([
      buildStrokeMark({ width: 3 }),
      buildTextMark({ text: 'breathe' }),
      buildLineMark(),
      buildSymbolMark({ symbol: 'accent' }),
      buildCommentMark(),
      buildStrokeMark({ kind: 'highlight', width: 20 }),
    ]);

    assert.deepEqual(
      calls.map(({ call, values }) => [call, values[1]]),
      [
        ['stroke', 40],
        ['stroke', 6],
        ['fillText', 25],
        ['stroke', 6],
        ['translate', -150],
        ['stroke', calls[5]?.values[1]],
      ],
    );
  });

  it('draws a numbered comment as its number', () => {
    const calls = paint([buildCommentMark({ at: [1, 1], id: 'c' })], {
      numbers: [['c', 12]],
    });

    assert.deepEqual(
      calls.find(({ call }) => call === 'arc')?.values.slice(0, 2),
      [100, 100],
    );
    assert.equal(calls.at(-1)?.values[0], '12');
  });

  it('keeps a mark inside its share of the row', () => {
    const [cut] = paint([buildStrokeMark()], { cut: { left: 50, right: 300 } });

    assert.deepEqual(cut?.clip, [50, 0, 250, 800]);
    assert.deepEqual(paint([buildStrokeMark()])[0]?.clip, [0, 0, 400, 800]);
    assert.deepEqual(paint([buildStrokeMark()], { cut: null }), []);
  });
});
