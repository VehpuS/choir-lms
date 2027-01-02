import type { LineMark, SheetMusicMark } from '@org/audio-library-models';
import { minBy } from 'es-toolkit';

import {
  markAt,
  markBox,
  marksAt,
  type MeasureText,
  type PixelBox,
} from '../placing/mark-geometry';
import type { MarksMap, PixelPoint } from '../placing/marks-map';
import type { MarksSurfaceState } from './marks-surface-types';
import { handlesOf } from './marks-svg';

/** One press that draws, erases, selects, moves, resizes or pulls an end, from its start to its end. */
export type MarksPress =
  | { kind: 'stroke'; pixels: PixelPoint[] }
  | { from: PixelPoint; kind: 'line'; to: PixelPoint }
  | { erased: Set<string>; from: PixelPoint; kind: 'erase' }
  | {
      from: PixelPoint;
      kind: 'move';
      marks: readonly SheetMusicMark[];
      /** Less than this is a tap. */
      slop: number;
      to: PixelPoint;
    }
  | { from: PixelPoint; kind: 'box'; to: PixelPoint }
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
export const MIN_MOVE_PX = 3;
/** A press that ends this near its start was a tap. */
export const TAP_SLOP_PX = 8;

export const pressDistance = (a: PixelPoint, b: PixelPoint) =>
  Math.hypot(a.x - b.x, a.y - b.y);

/** The selected marks, which only `Select` has hold of. */
export const selectedMarks = ({ state }: MarksPressContext) =>
  state.tool === 'select'
    ? state.marks.filter(({ id }) => state.selectedIds.includes(id))
    : [];

/** One of several selected marks moves them all. */
const grabGroup = (
  { map, measure }: MarksPressContext,
  marks: readonly SheetMusicMark[],
  spot: PixelPoint,
): MarksPress | undefined =>
  markAt(marks, spot, map, measure)
    ? { from: spot, kind: 'move', marks, slop: TAP_SLOP_PX, to: spot }
    : undefined;

/** What a press at `spot` takes hold of: the selected mark, its corner or its end. */
const grab = (
  context: MarksPressContext,
  spot: PixelPoint,
): MarksPress | undefined => {
  const selection = selectedMarks(context);

  if (context.state.isSelectingSeveral || selection.length > 1) {
    return grabGroup(context, selection, spot);
  }

  const [mark] = selection;
  const box = mark && markBox(mark, context.map, context.measure);

  if (!mark || !box) {
    return undefined;
  }

  const handles = handlesOf(mark, box, context.map);
  const handle = minBy([...handles], (place) => pressDistance(spot, place));

  if (handle && pressDistance(spot, handle) <= HANDLE_REACH_PX) {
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

  return isInside
    ? { from: spot, kind: 'move', marks: [mark], slop: MIN_MOVE_PX, to: spot }
    : undefined;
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
  const { isSelectingSeveral, tool } = context.state;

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

  return (
    grab(context, spot) ??
    (isSelectingSeveral ? { from: spot, kind: 'box', to: spot } : undefined)
  );
};

export const continuePress = (
  context: MarksPressContext,
  press: MarksPress,
  spot: PixelPoint,
): MarksPress => {
  if (press.kind === 'stroke') {
    const before = press.pixels[press.pixels.length - 1];

    if (!before || pressDistance(before, spot) >= MIN_STEP_PX) {
      press.pixels.push(spot);
    }

    return press;
  }

  if (press.kind === 'erase') {
    const steps = Math.max(
      1,
      Math.ceil(pressDistance(press.from, spot) / ERASE_STEP_PX),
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
