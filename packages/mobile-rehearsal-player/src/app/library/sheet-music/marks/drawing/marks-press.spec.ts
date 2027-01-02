import type { SheetMusicMark } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildCommentMark,
  buildLineMark,
  buildStrokeMark,
} from '../mark-test-fixtures.js';
import { estimateTextWidth, markBox } from '../placing/mark-geometry.js';
import type { PixelPoint } from '../placing/marks-map.js';
import { createPageMarksMap } from '../placing/page-marks-map.js';
import { finishPress, previewMarks } from './finish-press.js';
import {
  canGrabAt,
  continuePress,
  startPress,
  type MarksPressContext,
} from './marks-press.js';
import type {
  MarksSurfaceEvents,
  MarksSurfaceState,
} from './marks-surface-types.js';

const SIZE = { height: 600, width: 400 };
const MAP = createPageMarksMap({
  ...SIZE,
  boxes: [{ ...SIZE, left: 0, top: 0 }],
});
const LINE = buildStrokeMark({
  anchor: { kind: 'page', page: 0 },
  id: 'line',
  points: [
    [0.25, 0.25],
    [0.5, 0.25],
  ],
  width: 4,
});

const contextOf = (state: Partial<MarksSurfaceState>): MarksPressContext => ({
  map: MAP,
  measure: estimateTextWidth,
  state: {
    color: '#1f5fd6',
    isAnnotating: true,
    isBusy: false,
    isSelectingSeveral: false,
    marks: [LINE],
    selectedIds: [],
    shape: 'line',
    size: 3,
    tool: 'pen',
    ...state,
  },
});

/** Presses at the first spot, goes through the rest, and lets go. */
const press = (context: MarksPressContext, spots: readonly PixelPoint[]) => {
  const [first, ...rest] = spots;
  const added: SheetMusicMark[] = [];
  const changed: SheetMusicMark[] = [];
  const erased: string[][] = [];
  const selected: string[][] = [];
  const started = first && startPress(context, first);
  const events = {
    onAdd: (mark: SheetMusicMark) => added.push(mark),
    onChange: (marks: readonly SheetMusicMark[]) => changed.push(...marks),
    onErase: (ids: ReadonlySet<string>) => erased.push([...ids]),
    onSelect: (ids: readonly string[]) => selected.push([...ids]),
  } as unknown as MarksSurfaceEvents;

  if (started) {
    const ended = rest.reduce(
      (current, spot) => continuePress(context, current, spot),
      started,
    );

    finishPress(context, ended, events);

    return { added, changed, ended, erased, selected };
  }

  return { added, changed, ended: undefined, erased, selected };
};

describe('a press with the pen', () => {
  it('adds one thinned stroke in the tool’s color and width', () => {
    const { added } = press(
      contextOf({}),
      Array.from({ length: 50 }, (_, step) => ({ x: 40 + step * 4, y: 80 })),
    );
    const [mark] = added;

    assert.equal(added.length, 1);
    assert.ok(mark && 'points' in mark);
    assert.deepEqual(
      [mark.kind, mark.color, mark.width, mark.anchor],
      ['pen', '#1f5fd6', 3, { kind: 'page', page: 0 }],
    );
    assert.deepEqual(mark.points, [
      [0.1, 0.2],
      [0.59, 0.2],
    ]);
  });

  it('ends at the edge of the page', () => {
    const { added } = press(contextOf({ tool: 'highlight' }), [
      { x: 200, y: 300 },
      { x: 900, y: 300 },
    ]);
    const [mark] = added;

    assert.ok(mark && 'points' in mark);
    assert.deepEqual(mark.points.at(-1), [1, 0.75]);
  });
});

describe('a press with Lines and symbols', () => {
  const draw = (
    shape: MarksSurfaceState['shape'],
    from: PixelPoint,
    to: PixelPoint,
  ) => {
    const [mark] = press(contextOf({ shape, tool: 'shape' }), [from, to]).added;

    return mark?.kind === 'line' ? mark : undefined;
  };

  it('draws one line from end to end, level when it nearly is', () => {
    const nearly = draw('line', { x: 40, y: 80 }, { x: 240, y: 90 });
    const steep = draw('line', { x: 40, y: 80 }, { x: 240, y: 160 });

    assert.deepEqual(nearly?.points, [
      [0.1, 0.2],
      [0.6, 0.2],
    ]);
    assert.deepEqual(steep?.points, [
      [0.1, 0.2],
      [0.6, 0.4],
    ]);
    assert.deepEqual([steep?.shape, steep?.width], ['line', 3]);
  });

  it('draws the same level hairpin from either side', () => {
    const points = [
      [0.1, 0.2],
      [0.6, 0.2],
    ];

    assert.deepEqual(
      draw('crescendo', { x: 40, y: 80 }, { x: 240, y: 200 })?.points,
      points,
    );
    assert.deepEqual(
      draw('crescendo', { x: 240, y: 80 }, { x: 40, y: 80 })?.points,
      points,
    );
  });

  it('draws nothing for a tap', () => {
    assert.equal(draw('line', { x: 40, y: 80 }, { x: 42, y: 80 }), undefined);
  });

  it('pulls one end of the selected line and leaves the other', () => {
    const line = buildLineMark({
      anchor: { kind: 'page', page: 0 },
      id: 'line',
      points: [
        [0.25, 0.25],
        [0.5, 0.25],
      ],
    });
    const context = contextOf({
      marks: [line],
      selectedIds: ['line'],
      tool: 'select',
    });
    const pull = (from: PixelPoint, to: PixelPoint) => {
      const [mark] = press(context, [from, to]).changed;

      return mark?.kind === 'line' && mark.points;
    };

    assert.deepEqual(pull({ x: 200, y: 100 }, { x: 300, y: 200 }), [
      [0.25, 0.25],
      [0.75, 0.5],
    ]);
    assert.deepEqual(pull({ x: 100, y: 100 }, { x: 40, y: 100 }), [
      [0.1, 0.25],
      [0.5, 0.25],
    ]);
  });
});

describe('a press with the eraser', () => {
  it('removes every mark it rubs over, also between two readings', () => {
    const second = { ...LINE, id: 'second' };
    const far = buildCommentMark({ at: [0.9, 1.4], id: 'far' });
    const { erased } = press(
      contextOf({ marks: [LINE, second, far], tool: 'eraser' }),
      [
        { x: 150, y: 20 },
        { x: 150, y: 260 },
      ],
    );

    assert.deepEqual(erased, [['line', 'second']]);
  });

  it('does nothing where there is no mark', () => {
    assert.deepEqual(
      press(contextOf({ tool: 'eraser' }), [{ x: 10, y: 500 }]).erased,
      [],
    );
  });
});

describe('a press with Select', () => {
  const selected = contextOf({ selectedIds: ['line'], tool: 'select' });

  it('takes hold only of the mark that was selected first', () => {
    assert.equal(canGrabAt(selected, { x: 150, y: 100 }), true);
    assert.equal(
      canGrabAt(contextOf({ tool: 'select' }), { x: 150, y: 100 }),
      false,
    );
    assert.equal(canGrabAt(selected, { x: 150, y: 300 }), false);
  });

  it('moves the mark, and shows it on the way', () => {
    const { changed, ended } = press(selected, [
      { x: 150, y: 100 },
      { x: 190, y: 140 },
    ]);
    const moved = {
      ...LINE,
      points: [
        [0.35, 0.35],
        [0.6, 0.35],
      ],
    };

    assert.deepEqual(changed, [moved]);
    assert.deepEqual(previewMarks(selected, ended), [moved]);
  });

  it('leaves the mark alone when the finger hardly moved', () => {
    assert.deepEqual(
      press(selected, [
        { x: 150, y: 100 },
        { x: 151, y: 101 },
      ]).changed,
      [],
    );
  });

  it('resizes from the corner, in proportion', () => {
    const box = markBox(LINE, MAP);

    assert.ok(box);

    const { changed } = press(selected, [
      { x: box.x + box.width, y: box.y + box.height },
      { x: box.x + box.width * 2, y: box.y + box.height * 2 },
    ]);
    const [mark] = changed;

    assert.ok(mark && 'points' in mark);
    assert.deepEqual(mark.points, [
      [0.25, 0.25],
      [0.75, 0.25],
    ]);
    assert.equal(mark.width, 4);
  });
});

describe('a press while several marks are selected', () => {
  const low = {
    ...LINE,
    id: 'low',
    points: [
      [0.25, 0.75],
      [0.5, 0.75],
    ],
  } as typeof LINE;
  const pin = buildCommentMark({ at: [0.9, 1.4], id: 'pin' });
  const several = (selectedIds: readonly string[]) =>
    contextOf({
      isSelectingSeveral: true,
      marks: [LINE, low, pin],
      selectedIds,
      tool: 'select',
    });

  it('adds every mark the box touches to those selected before', () => {
    const { changed, selected } = press(several(['pin']), [
      { x: 20, y: 320 },
      { x: 120, y: 60 },
    ]);

    assert.deepEqual(selected, [['pin', 'line', 'low']]);
    assert.deepEqual(changed, []);
  });

  it('adds or drops one with a tap, and drops all beside them', () => {
    const tapAt = (selectedIds: readonly string[], spot: PixelPoint) =>
      press(several(selectedIds), [spot, { x: spot.x + 4, y: spot.y }])
        .selected;

    assert.deepEqual(tapAt(['line'], { x: 150, y: 300 }), [['line', 'low']]);
    assert.deepEqual(tapAt(['line', 'low'], { x: 150, y: 300 }), [['line']]);
    assert.deepEqual(tapAt(['line', 'low'], { x: 300, y: 200 }), [[]]);
  });

  it('moves them all by the same distance, as one change', () => {
    const { changed } = press(several(['line', 'low']), [
      { x: 150, y: 300 },
      { x: 190, y: 340 },
    ]);

    assert.deepEqual(
      changed.map((mark) => ('points' in mark ? mark.points[0] : undefined)),
      [
        [0.35, 0.35],
        [0.35, 0.85],
      ],
    );
  });

  it('does not take hold of a mark’s corner', () => {
    const box = markBox(LINE, MAP);

    assert.ok(box);
    assert.equal(
      canGrabAt(several(['line']), {
        x: box.x + box.width + 6,
        y: box.y + box.height + 6,
      }),
      false,
    );
  });
});
