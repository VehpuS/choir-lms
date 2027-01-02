import {
  clampMarkSize,
  createSheetMusicMarkId,
  markSizeRange,
  markStyleKey,
  type MarkPoint,
  type SheetMusicMark,
} from '@org/audio-library-models';

import type { MarkStyle } from '../preferences/marks-preferences';

// How far beside the first a duplicate lands: in page widths, or on a score in
// bars and staff-line gaps.
const PAGE_OFFSET: MarkPoint = [0.03, 0.03];
const STAFF_OFFSET: MarkPoint = [0.1, 1];

const sizeOfMark = (mark: SheetMusicMark): number | undefined => {
  if ('points' in mark) {
    return mark.width;
  }

  return mark.kind === 'comment' ? undefined : mark.size;
};

export const styleOfMark = (mark: SheetMusicMark): MarkStyle => ({
  color: mark.color,
  size: sizeOfMark(mark),
});

export const withMarkStyle = (
  mark: SheetMusicMark,
  { color = mark.color, size }: Partial<MarkStyle>,
): SheetMusicMark => {
  const range = markSizeRange(markStyleKey(mark));
  const colored = { ...mark, color };

  if (size === undefined || !range) {
    return colored;
  }

  const held = clampMarkSize(size, range);

  if ('points' in colored) {
    return { ...colored, width: held };
  }

  return colored.kind === 'comment' ? colored : { ...colored, size: held };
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
