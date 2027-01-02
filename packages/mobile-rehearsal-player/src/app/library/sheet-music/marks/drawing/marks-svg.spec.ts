import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildCommentMark,
  buildStrokeMark,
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

  it('leaves out a mark whose place is not shown', () => {
    const elsewhere = buildStrokeMark({ color: '#123456' });

    assert.ok(!draw({ marks: [elsewhere] }).includes('#123456'));
  });

  it('frames the selected mark, with a handle where it has a size', () => {
    const marks = [
      buildTextMark({ anchor: ON_PAGE, id: 'text' }),
      buildCommentMark({ id: 'pin' }),
    ];
    const handles = (selectedId?: string) =>
      (draw({ marks, selectedId }).match(/<circle/g) ?? []).length;

    assert.ok(!draw({ marks }).includes('stroke-dasharray'));
    assert.ok(draw({ marks, selectedId: 'pin' }).includes('stroke-dasharray'));
    // The pin is a circle itself.
    assert.equal(handles('pin'), 1);
    assert.equal(handles('text'), 2);
  });
});
