import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildCommentMark,
  buildStrokeMark,
  buildTextMark,
} from '../mark-test-fixtures.js';
import { markAt, markBox, moveMark, scaleMark } from './mark-geometry.js';
import { createPageMarksMap } from './page-marks-map.js';
import { createScoreMarksMap } from './score-marks-map.js';

const PAGES = createPageMarksMap({
  boxes: [0, 1].map((page) => ({
    height: 600,
    left: 0,
    top: page * 612,
    width: 400,
  })),
  height: 1212,
  width: 400,
});
const SCORE = createScoreMarksMap({
  barEdges: [0, 100, 200],
  height: 300,
  staves: [
    { height: 40, partId: 'P1', staff: 0, top: 50 },
    { height: 40, partId: 'P2', staff: 0, top: 200 },
  ],
  width: 200,
  zoom: 1,
});
const STROKE = buildStrokeMark({
  anchor: { kind: 'page', page: 0 },
  id: 'line',
  points: [
    [0.25, 0.25],
    [0.5, 0.25],
  ],
  width: 4,
});
const TEXT = buildTextMark({
  anchor: { kind: 'page', page: 0 },
  at: [0.25, 0.5],
  id: 'text',
  size: 20,
  text: 'soft',
});

describe('markAt', () => {
  it('finds a thin line from a fingertip away, and nothing further off', () => {
    assert.equal(markAt([STROKE], { x: 150, y: 108 }, PAGES)?.id, 'line');
    assert.equal(markAt([STROKE], { x: 150, y: 130 }, PAGES), undefined);
  });

  it('takes the mark drawn last', () => {
    const above = { ...STROKE, id: 'above' };

    assert.equal(
      markAt([STROKE, above], { x: 150, y: 100 }, PAGES)?.id,
      'above',
    );
  });

  it('does not find a mark whose page is not there', () => {
    const elsewhere = {
      ...STROKE,
      anchor: { kind: 'page', page: 9 } as const,
    };

    assert.equal(markAt([elsewhere], { x: 150, y: 100 }, PAGES), undefined);
  });
});

describe('moveMark', () => {
  it('moves by the distance on screen', () => {
    assert.deepEqual(moveMark(STROKE, { x: 40, y: -20 }, PAGES), {
      ...STROKE,
      points: [
        [0.35, 0.2],
        [0.6, 0.2],
      ],
    });
  });

  it('belongs to the page it was dropped on', () => {
    const moved = moveMark(STROKE, { x: 0, y: 612 }, PAGES);

    assert.deepEqual(moved, {
      ...STROKE,
      anchor: { kind: 'page', page: 1 },
    });
  });

  it('belongs to the staff it was dropped on', () => {
    const comment = buildCommentMark({
      anchor: { kind: 'staff', partId: 'P1', staff: 0 },
      at: [1.5, 2],
    });

    assert.deepEqual(moveMark(comment, { x: 0, y: 150 }, SCORE), {
      ...comment,
      anchor: { kind: 'staff', partId: 'P2', staff: 0 },
    });
  });
});

describe('scaleMark', () => {
  it('resizes a stroke from its top left corner and keeps its width', () => {
    assert.deepEqual(scaleMark(STROKE, 2, PAGES), {
      ...STROKE,
      points: [
        [0.25, 0.25],
        [0.75, 0.25],
      ],
    });
  });

  it('resizes a text by its letters, within their limits', () => {
    assert.deepEqual(scaleMark(TEXT, 1.2, PAGES), { ...TEXT, size: 24 });
    assert.deepEqual(scaleMark(TEXT, 50, PAGES), { ...TEXT, size: 32 });
  });

  it('leaves a comment pin as it is', () => {
    const comment = buildCommentMark();

    assert.equal(scaleMark(comment, 2, PAGES), comment);
  });
});

describe('markBox', () => {
  it('frames a text by its measured width, above its baseline', () => {
    const box = markBox(TEXT, PAGES, () => 50);

    assert.ok(box);
    assert.equal(box.x, 94);
    assert.equal(box.width, 62);
    assert.ok(box.y < 180 && box.y + box.height > 200);
  });
});
