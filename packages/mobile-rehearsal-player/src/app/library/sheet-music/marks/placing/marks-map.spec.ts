import type { MarkAnchor } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createPageMarksMap } from './page-marks-map.js';
import {
  buildScoreStaves,
  createScoreMarksMap,
  fillBarEdges,
} from './score-marks-map.js';

const ALTO: MarkAnchor = { kind: 'staff', partId: 'P2', staff: 0 };
const STAVES = [
  { height: 40, partId: 'P1', staff: 0, top: 50 },
  { height: 40, partId: 'P2', staff: 0, top: 150 },
];

const buildScoreMap = (zoom = 1, staves = STAVES) =>
  createScoreMarksMap({
    barEdges: [100, 200, 400].map((edge) => edge * zoom),
    height: 250 * zoom,
    staves,
    width: 400 * zoom,
    zoom,
  });

describe('createScoreMarksMap', () => {
  it('places a point by bar and by staff-line gap', () => {
    assert.deepEqual(buildScoreMap().toPixel(ALTO, [2.5, 4]), {
      x: 300,
      y: 190,
    });
    assert.deepEqual(buildScoreMap(2).toPixel(ALTO, [2.5, 4]), {
      x: 600,
      y: 380,
    });
  });

  it('reads back the point a spot stands for, also outside the bars', () => {
    const map = buildScoreMap(1.5);

    for (const point of [
      [1, 0],
      [2.25, -3],
      [0.5, 9],
      [3.5, 2],
    ] as const) {
      const pixel = map.toPixel(ALTO, point);

      assert.ok(pixel);
      map.toPoint(ALTO, pixel)?.forEach((value, index) => {
        assert.ok(Math.abs(value - (point[index] ?? 0)) < 1e-9);
      });
    }
  });

  it('holds a mark by the nearest staff', () => {
    assert.deepEqual(buildScoreMap().anchorAt({ x: 5, y: 125 }), ALTO);
    assert.deepEqual(buildScoreMap(2).anchorAt({ x: 5, y: 0 }), {
      kind: 'staff',
      partId: 'P1',
      staff: 0,
    });
  });

  it('follows a staff when the parts above it are hidden, and hides with it', () => {
    const altoOnly = [{ height: 40, partId: 'P2', staff: 0, top: 50 }];
    const sopranoOnly = STAVES.slice(0, 1);

    assert.deepEqual(buildScoreMap(1, altoOnly).toPixel(ALTO, [1, 0]), {
      x: 100,
      y: 50,
    });
    assert.equal(buildScoreMap(1, sopranoOnly).toPixel(ALTO, [1, 0]), null);
  });

  it('does not show a page mark on a score', () => {
    assert.equal(
      buildScoreMap().toPixel({ kind: 'page', page: 0 }, [0.5, 0.5]),
      null,
    );
  });
});

describe('buildScoreStaves', () => {
  const lines = [0, 100, 200].map((y) => ({ height: 40, y }));

  it('gives each staff its part, with both staves of a piano', () => {
    assert.deepEqual(
      buildScoreStaves(lines, [
        { id: 'P1', staffCount: 1 },
        { id: 'P2', staffCount: 2 },
      ]).map(({ partId, staff }) => [partId, staff]),
      [
        ['P1', 0],
        ['P2', 0],
        ['P2', 1],
      ],
    );
  });

  it('names staves by their place when the parts do not add up', () => {
    assert.deepEqual(
      buildScoreStaves(lines, [{ id: 'P1', staffCount: 1 }]).map(
        ({ partId }) => partId,
      ),
      ['staff:0', 'staff:1', 'staff:2'],
    );
  });
});

describe('fillBarEdges', () => {
  it('ends with the end of the run', () => {
    assert.deepEqual(
      fillBarEdges({
        barCount: 2,
        firstBar: 33,
        offsets: new Map([
          [33, 10],
          [34, 60],
        ]),
        width: 100,
      }),
      [10, 60, 100],
    );
  });

  it('spreads the bars of a run that was not drawn', () => {
    assert.deepEqual(
      fillBarEdges({
        barCount: 4,
        firstBar: 1,
        offsets: new Map(),
        width: 400,
      }),
      [0, 100, 200, 300, 400],
    );
  });

  it('puts a bar without a place between its neighbors', () => {
    assert.deepEqual(
      fillBarEdges({
        barCount: 3,
        firstBar: 1,
        offsets: new Map([
          [1, 0],
          [3, 200],
        ]),
        width: 300,
      }),
      [0, 100, 200, 300],
    );
  });
});

describe('createPageMarksMap', () => {
  const build = (scale = 1) =>
    createPageMarksMap({
      boxes: [0, 1].map((page) => ({
        height: 600 * scale,
        left: 10,
        top: page * 612 * scale,
        width: 400 * scale,
      })),
      height: 1212 * scale,
      width: 420 * scale,
    });
  const SECOND_PAGE: MarkAnchor = { kind: 'page', page: 1 };

  it('places a point in page widths on both axes', () => {
    assert.deepEqual(build().toPixel(SECOND_PAGE, [0.5, 1]), {
      x: 210,
      y: 1012,
    });
    assert.deepEqual(
      build().toPoint(SECOND_PAGE, { x: 210, y: 1012 }),
      [0.5, 1],
    );
  });

  it('scales widths with the page', () => {
    assert.equal(build().unitOf(SECOND_PAGE), 1);
    assert.equal(build(2).unitOf(SECOND_PAGE), 2);
  });

  it('takes the nearest page, and keeps a mark inside it', () => {
    const map = build();

    assert.deepEqual(map.anchorAt({ x: 0, y: 610 }), SECOND_PAGE);
    assert.deepEqual(map.keepWithin(SECOND_PAGE, { x: 999, y: 0 }), {
      x: 410,
      y: 612,
    });
  });

  it('does not show a mark of a page the file no longer has', () => {
    assert.equal(build().toPixel({ kind: 'page', page: 7 }, [0, 0]), null);
  });
});
