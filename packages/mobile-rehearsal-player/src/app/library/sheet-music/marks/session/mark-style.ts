import {
  clampMarkSize,
  createSheetMusicMarkId,
  markSizeRange,
  type MarkPoint,
  type SheetMusicMark,
} from '@org/audio-library-models';

import type { MarkStyle } from '../preferences/marks-preferences';

// How far beside the first a duplicate lands: in page widths, or on a score in
// bars and staff-line gaps.
const PAGE_OFFSET: MarkPoint = [0.03, 0.03];
const STAFF_OFFSET: MarkPoint = [0.1, 1];

export const styleOfMark = (mark: SheetMusicMark): MarkStyle => ({
  color: mark.color,
  size:
    'points' in mark
      ? mark.width
      : mark.kind === 'text'
        ? mark.size
        : undefined,
});

export const withMarkStyle = (
  mark: SheetMusicMark,
  { color = mark.color, size }: Partial<MarkStyle>,
): SheetMusicMark => {
  const range = markSizeRange(mark.kind);
  const colored = { ...mark, color };

  if (size === undefined || !range) {
    return colored;
  }

  const held = clampMarkSize(size, range);

  return 'points' in colored
    ? { ...colored, width: held }
    : colored.kind === 'text'
      ? { ...colored, size: held }
      : colored;
};

/** A copy with an id of its own, a little beside the first so both are seen. */
export const duplicateMark = (mark: SheetMusicMark): SheetMusicMark => {
  const [dx, dy] = mark.anchor.kind === 'page' ? PAGE_OFFSET : STAFF_OFFSET;
  const shift = ([x, y]: MarkPoint): MarkPoint => [x + dx, y + dy];
  const own = {
    createdAt: new Date().toISOString(),
    id: createSheetMusicMarkId(),
  };

  return 'points' in mark
    ? { ...mark, ...own, points: mark.points.map(shift) }
    : { ...mark, ...own, at: shift(mark.at) };
};
