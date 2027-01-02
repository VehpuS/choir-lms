import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildCommentMark,
  buildLineMark,
  buildStrokeMark,
  buildSymbolMark,
  buildTextMark,
} from '../mark-test-fixtures.js';
import { createPageMarksMap } from '../placing/page-marks-map.js';
import { drawMarks, strokePath } from './marks-svg.js';

const ON_PAGE = { kind: 'page', page: 0 } as const;
const SIZE = { height: 600, width: 400 };
const MAP = createPageMarksMap({
  ...SIZE,
  boxes: [{ ...SIZE, left: 0, top: 0 }],
});

const draw = (options: Partial<Parameters<typeof drawMarks>[0]>) =>
  drawMarks({
    ...SIZE,
    canOpenComments: false,
    map: MAP,
    marks: [],
    ...options,
  });

describe('strokePath', () => {
  it('draws a dot, a line and a curve', () => {
    assert.equal(strokePath([{ x: 1, y: 2 }]), 'M1 2h0.1');
    assert.equal(
      strokePath([
        { x: 0, y: 0 },
        { x: 10, y: 0 },
      ]),
      'M0 0L10 0',
    );
    assert.equal(
      strokePath([
        { x: 0, y: 0 },
        { x: 10, y: 10 },
        { x: 20, y: 0 },
      ]),
      'M0 0Q10 10 15 5L20 0',
    );
  });
});

describe('drawMarks', () => {
  it('spells out what was typed, so a text can never become markup', () => {
    const drawn = draw({
      canOpenComments: true,
      marks: [
        buildTextMark({ anchor: ON_PAGE, text: '<script>"a" & b</script>' }),
        buildCommentMark({ text: '"><img src=x>' }),
      ],
    });

    assert.ok(!drawn.includes('<script'));
    assert.ok(!drawn.includes('<img'));
    assert.ok(drawn.includes('&#60;script&#62;'));
  });

  it('puts highlights under the other marks, see-through', () => {
    const drawn = draw({
      marks: [
        buildStrokeMark({ anchor: ON_PAGE, color: '#d92d20', id: 'pen' }),
        buildStrokeMark({
          anchor: ON_PAGE,
          color: '#ffd21f',
          id: 'highlight',
          kind: 'highlight',
        }),
      ],
    });

    assert.ok(drawn.indexOf('#ffd21f') < drawn.indexOf('#d92d20'));
    assert.match(drawn, /mix-blend-mode:multiply/);
  });

  it('makes comment pins buttons only while reading', () => {
    const marks = [buildCommentMark({ id: 'pin' })];

    assert.match(
      draw({ canOpenComments: true, marks }),
      /data-mark-id="pin" role="button"/,
    );
    assert.ok(!draw({ marks }).includes('role="button"'));
  });

  it('draws hairpins open at their loud end, and symbols at their size', () => {
    const hairpin = (shape: 'crescendo' | 'diminuendo') =>
      draw({
        marks: [
          buildLineMark({
            anchor: ON_PAGE,
            points: [
              [0.1, 0.5],
              [0.5, 0.5],
            ],
            shape,
            width: 20,
          }),
        ],
      });

    assert.ok(hairpin('crescendo').includes('M200 190L40 200L200 210'));
    assert.ok(hairpin('diminuendo').includes('M40 190L200 200L40 210'));
    assert.ok(
      draw({
        marks: [buildSymbolMark({ anchor: ON_PAGE, at: [0.5, 0.5], size: 30 })],
      }).includes('translate(200 200) scale(30)'),
    );
  });

  it('leaves out a mark whose place is not shown', () => {
    const elsewhere = buildStrokeMark({ color: '#123456' });

    assert.ok(!draw({ marks: [elsewhere] }).includes('#123456'));
  });

  it('frames the selected mark, with a handle where it has a size', () => {
    const marks = [
      buildTextMark({ anchor: ON_PAGE, id: 'text' }),
      buildCommentMark({ id: 'pin' }),
      buildLineMark({
        anchor: ON_PAGE,
        id: 'line',
        points: [
          [0, 0],
          [1, 1],
        ],
      }),
    ];
    const handles = (...selectedIds: string[]) =>
      (draw({ hasHandles: true, marks, selectedIds }).match(/<circle/g) ?? [])
        .length;

    assert.ok(!draw({ marks }).includes('stroke-dasharray'));
    assert.ok(
      draw({ marks, selectedIds: ['pin'] }).includes('stroke-dasharray'),
    );
    // The pin is a circle itself.
    assert.equal(handles('pin'), 1);
    assert.equal(handles('text'), 2);
    assert.equal(
      draw({ marks, selectedIds: ['text', 'line'] }).match(/<circle/g)?.length,
      1,
      'several selected marks have frames and no handles',
    );
    // One at each end.
    assert.equal(handles('line'), 3);
  });
});
