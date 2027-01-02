import { minBy } from 'es-toolkit';
import {
  createSheetMusicMarkId,
  type LineMark,
  type SheetMusicMark,
} from '@org/audio-library-models';

import { finishStroke } from '../placing/finish-stroke';
import { placeLine, pullLineEnd } from '../placing/line-ends';
import {
  markBox,
  marksAt,
  moveMark,
  scaleMark,
  type MeasureText,
  type PixelBox,
} from '../placing/mark-geometry';
import type { MarksMap, PixelPoint } from '../placing/marks-map';
import { createLineMark, isLineShape } from '../shapes/mark-shapes';
import type {
  MarksSurfaceEvents,
  MarksSurfaceState,
} from './marks-surface-types';
import { handlesOf, resizeHandleOf } from './marks-svg';

/** One press that draws, erases, moves, resizes or pulls an end, from its start to its end. */
export type MarksPress =
  | { kind: 'stroke'; pixels: PixelPoint[] }
  | { from: PixelPoint; kind: 'line'; to: PixelPoint }
  | { erased: Set<string>; from: PixelPoint; kind: 'erase' }
  | { from: PixelPoint; kind: 'move'; mark: SheetMusicMark; to: PixelPoint }
  | { box: PixelBox; kind: 'resize'; mark: SheetMusicMark; to: PixelPoint }
  | {
      from: PixelPoint;
      index: number;
      kind: 'end';
      mark: LineMark;
      to: PixelPoint;
    };

export type MarksPressContext = {
  map: MarksMap;
  measure: MeasureText;
  state: MarksSurfaceState;
};

const HANDLE_REACH_PX = 18;
const GRAB_PADDING_PX = 8;
// Closer points than this add nothing to a line.
const MIN_STEP_PX = 1.5;
// A quick rub skips pixels; what lies between two readings is erased too.
const ERASE_STEP_PX = 6;
const MIN_MOVE_PX = 3;
// A shorter line was a tap.
const MIN_LINE_PX = 8;

const distance = (a: PixelPoint, b: PixelPoint) =>
  Math.hypot(a.x - b.x, a.y - b.y);

const selectedOf = ({ state }: MarksPressContext) =>
  state.marks.find(({ id }) => id === state.selectedId);

/** What a press at `spot` takes hold of: the selected mark, its corner or its end. */
const grab = (
  context: MarksPressContext,
  spot: PixelPoint,
): MarksPress | undefined => {
  const mark =
    context.state.tool === 'select' ? selectedOf(context) : undefined;
  const box = mark && markBox(mark, context.map, context.measure);

  if (!mark || !box) {
    return undefined;
  }

  const handles = handlesOf(mark, box, context.map);
  const handle = minBy([...handles], (place) => distance(spot, place));

  if (handle && distance(spot, handle) <= HANDLE_REACH_PX) {
    return mark.kind === 'line'
      ? {
          from: handle,
          index: handles.indexOf(handle),
          kind: 'end',
          mark,
          to: handle,
        }
      : { box, kind: 'resize', mark, to: handle };
  }

  const isInside =
    spot.x >= box.x - GRAB_PADDING_PX &&
    spot.x <= box.x + box.width + GRAB_PADDING_PX &&
    spot.y >= box.y - GRAB_PADDING_PX &&
    spot.y <= box.y + box.height + GRAB_PADDING_PX;

  return isInside ? { from: spot, kind: 'move', mark, to: spot } : undefined;
};

export const canGrabAt = (
  context: MarksPressContext,
  spot: PixelPoint,
): boolean => grab(context, spot) !== undefined;

const eraseAt = (
  context: MarksPressContext,
  erased: Set<string>,
  spot: PixelPoint,
) =>
  marksAt(context.state.marks, spot, context.map, context.measure).forEach(
    ({ id }) => erased.add(id),
  );

export const startPress = (
  context: MarksPressContext,
  spot: PixelPoint,
): MarksPress | undefined => {
  const { tool } = context.state;

  if (tool === 'pen' || tool === 'highlight') {
    return { kind: 'stroke', pixels: [spot] };
  }

  if (tool === 'shape') {
    return { from: spot, kind: 'line', to: spot };
  }

  if (tool === 'eraser') {
    const erased = new Set<string>();

    eraseAt(context, erased, spot);

    return { erased, from: spot, kind: 'erase' };
  }

  return grab(context, spot);
};

export const continuePress = (
  context: MarksPressContext,
  press: MarksPress,
  spot: PixelPoint,
): MarksPress => {
  if (press.kind === 'stroke') {
    const before = press.pixels[press.pixels.length - 1];

    if (!before || distance(before, spot) >= MIN_STEP_PX) {
      press.pixels.push(spot);
    }

    return press;
  }

  if (press.kind === 'erase') {
    const steps = Math.max(
      1,
      Math.ceil(distance(press.from, spot) / ERASE_STEP_PX),
    );

    for (let step = 1; step <= steps; step += 1) {
      eraseAt(context, press.erased, {
        x: press.from.x + ((spot.x - press.from.x) * step) / steps,
        y: press.from.y + ((spot.y - press.from.y) * step) / steps,
      });
    }

    return { ...press, from: spot };
  }

  return { ...press, to: spot };
};

const hasMoved = (press: MarksPress): boolean =>
  press.kind === 'move' || press.kind === 'end'
    ? distance(press.from, press.to) >= MIN_MOVE_PX
    : press.kind === 'resize' &&
      distance(resizeHandleOf(press.box), press.to) >= MIN_MOVE_PX;

/** The grabbed mark where the press has brought it. */
const changedMark = (
  { map, measure }: MarksPressContext,
  press: Extract<MarksPress, { mark: SheetMusicMark }>,
): SheetMusicMark => {
  if (press.kind === 'move') {
    return moveMark(
      press.mark,
      { x: press.to.x - press.from.x, y: press.to.y - press.from.y },
      map,
      measure,
    );
  }

  if (press.kind === 'end') {
    return pullLineEnd(press.mark, press.index, press.to, map);
  }

  // How far along the frame's diagonal the corner was pulled.
  const { height, width, x, y } = press.box;
  const scale =
    ((press.to.x - x) * width + (press.to.y - y) * height) /
    (width * width + height * height);

  return scaleMark(press.mark, scale, map);
};

/** The line a press has drawn so far; undefined while it is no more than a tap. */
export const lineOfPress = (
  { map, state }: MarksPressContext,
  press: MarksPress | undefined,
): LineMark | undefined => {
  const { color, shape, size } = state;

  if (
    press?.kind !== 'line' ||
    !isLineShape(shape) ||
    distance(press.from, press.to) < MIN_LINE_PX
  ) {
    return undefined;
  }

  const placed = placeLine(shape, press.from, press.to, map);

  return placed ? createLineMark({ ...placed, color, shape, size }) : undefined;
};

/** The marks as they look halfway through a press. */
export const previewMarks = (
  context: MarksPressContext,
  press: MarksPress | undefined,
): readonly SheetMusicMark[] => {
  const { marks } = context.state;

  if (press?.kind === 'erase') {
    return marks.filter(({ id }) => !press.erased.has(id));
  }

  if (press && 'mark' in press && hasMoved(press)) {
    const changed = changedMark(context, press);

    return marks.map((mark) => (mark.id === changed.id ? changed : mark));
  }

  return marks;
};

/** Says what a finished press did, as one step. */
export const finishPress = (
  context: MarksPressContext,
  press: MarksPress,
  events: MarksSurfaceEvents,
): void => {
  if (press.kind === 'stroke') {
    const { color, size, tool } = context.state;
    const stroke = finishStroke(press.pixels, context.map);

    if (stroke && (tool === 'pen' || tool === 'highlight')) {
      events.onAdd({
        ...stroke,
        color,
        createdAt: new Date().toISOString(),
        id: createSheetMusicMarkId(),
        kind: tool,
        width: size,
      });
    }
  } else if (press.kind === 'line') {
    const line = lineOfPress(context, press);

    if (line) {
      events.onAdd(line);
    }
  } else if (press.kind === 'erase') {
    if (press.erased.size > 0) {
      events.onErase(press.erased);
    }
  } else if (hasMoved(press)) {
    events.onChange(changedMark(context, press));
  }
};
