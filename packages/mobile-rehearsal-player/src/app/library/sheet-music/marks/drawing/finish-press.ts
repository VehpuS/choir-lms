import {
  createSheetMusicMarkId,
  replaceSheetMusicMarks,
  type LineMark,
  type SheetMusicMark,
} from '@org/audio-library-models';
import { union, xor } from 'es-toolkit';

import { finishStroke } from '../placing/finish-stroke';
import { placeLine, pullLineEnd } from '../placing/line-ends';
import {
  boxBetween,
  markAt,
  marksInBox,
  moveMark,
  scaleMark,
  type PixelBox,
} from '../placing/mark-geometry';
import type { PixelPoint } from '../placing/marks-map';
import { createLineMark, isLineShape } from '../shapes/mark-shapes';
import {
  MIN_MOVE_PX,
  TAP_SLOP_PX,
  pressDistance,
  type MarksPress,
  type MarksPressContext,
} from './marks-press';
import type { MarksSurfaceEvents } from './marks-surface-types';
import { resizeHandleOf } from './marks-svg';

type ChangingPress = Extract<MarksPress, { kind: 'end' | 'move' | 'resize' }>;

const isChanging = (press: MarksPress | undefined): press is ChangingPress =>
  press?.kind === 'move' || press?.kind === 'resize' || press?.kind === 'end';

const hasMoved = (press: ChangingPress): boolean => {
  if (press.kind === 'move') {
    return pressDistance(press.from, press.to) >= press.slop;
  }

  const from = press.kind === 'end' ? press.from : resizeHandleOf(press.box);

  return pressDistance(from, press.to) >= MIN_MOVE_PX;
};

/** The grabbed marks where the press has brought them. */
const changedMarks = (
  { map, measure }: MarksPressContext,
  press: ChangingPress,
): SheetMusicMark[] => {
  if (press.kind === 'move') {
    const by = { x: press.to.x - press.from.x, y: press.to.y - press.from.y };

    return press.marks.map((mark) => moveMark(mark, by, map, measure));
  }

  if (press.kind === 'end') {
    return [pullLineEnd(press.mark, press.index, press.to, map)];
  }

  // How far along the frame's diagonal the corner was pulled.
  const { height, width, x, y } = press.box;
  const scale =
    ((press.to.x - x) * width + (press.to.y - y) * height) /
    (width * width + height * height);

  return [scaleMark(press.mark, scale, map)];
};

/** The box a press has drawn so far; undefined while it is no more than a tap. */
export const boxOfPress = (
  press: MarksPress | undefined,
): PixelBox | undefined =>
  press?.kind === 'box' && pressDistance(press.from, press.to) >= TAP_SLOP_PX
    ? boxBetween(press.from, press.to)
    : undefined;

/** The line a press has drawn so far; undefined while it is no more than a tap. */
export const lineOfPress = (
  { map, state }: MarksPressContext,
  press: MarksPress | undefined,
): LineMark | undefined => {
  const { color, shape, size } = state;

  if (
    press?.kind !== 'line' ||
    !isLineShape(shape) ||
    pressDistance(press.from, press.to) < TAP_SLOP_PX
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

  if (isChanging(press) && hasMoved(press)) {
    return replaceSheetMusicMarks(marks, changedMarks(context, press));
  }

  return marks;
};

/** What is selected after a tap that adds a mark or drops it. */
export const withTap = (
  { map, measure, state }: MarksPressContext,
  spot: PixelPoint,
): readonly string[] => {
  const mark = markAt(state.marks, spot, map, measure);

  return mark ? xor(state.selectedIds, [mark.id]) : [];
};

const selectWithPress = (
  context: MarksPressContext,
  press: Extract<MarksPress, { kind: 'box' }>,
  events: MarksSurfaceEvents,
) => {
  const { map, measure, state } = context;
  const box = boxOfPress(press);
  const boxed = box ? marksInBox(state.marks, box, map, measure) : [];

  events.onSelect(
    box
      ? union(
          state.selectedIds,
          boxed.map(({ id }) => id),
        )
      : withTap(context, press.to),
  );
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
  } else if (press.kind === 'box') {
    selectWithPress(context, press, events);
  } else if (hasMoved(press)) {
    events.onChange(changedMarks(context, press));
  } else if (context.state.isSelectingSeveral) {
    events.onSelect(withTap(context, press.to));
  }
};
