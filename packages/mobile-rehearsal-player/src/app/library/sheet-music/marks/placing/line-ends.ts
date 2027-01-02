import {
  roundMarkPoint,
  type LineMark,
  type MarkAnchor,
  type MarkLineShape,
  type MarkPoint,
} from '@org/audio-library-models';
import { sortBy } from 'es-toolkit';

import { markPixels, placeAt } from './mark-geometry';
import type { MarksMap, PixelPoint } from './marks-map';

// A line that rises less than this for its length was meant to be level.
const LEVEL_SLOPE = 0.09;

/** Where a line's moving end goes: level with the other when it is nearly so. */
const levelWith = (
  shape: MarkLineShape,
  fixed: PixelPoint,
  moving: PixelPoint,
): PixelPoint =>
  shape !== 'line' ||
  Math.abs(moving.y - fixed.y) <= Math.abs(moving.x - fixed.x) * LEVEL_SLOPE
    ? { x: moving.x, y: fixed.y }
    : moving;

/** A hairpin reads from left to right, whichever way it was drawn. */
const inOrder = (
  shape: MarkLineShape,
  ends: readonly PixelPoint[],
): PixelPoint[] =>
  shape === 'line' ? [...ends] : sortBy([...ends], [({ x }) => x]);

/** A drawn line, fixed to the staff or page it started on; null where neither is. */
export const placeLine = (
  shape: MarkLineShape,
  from: PixelPoint,
  to: PixelPoint,
  map: MarksMap,
): { anchor: MarkAnchor; points: MarkPoint[] } | null => {
  const anchor = map.anchorAt(from);

  if (!anchor) {
    return null;
  }

  const end = map.keepWithin(anchor, levelWith(shape, from, to));
  const points = inOrder(shape, [map.keepWithin(anchor, from), end]).flatMap(
    (pixel) => {
      const point = map.toPoint(anchor, pixel);

      return point ? [roundMarkPoint(point)] : [];
    },
  );

  return points.length > 1 ? { anchor, points } : null;
};

/** The line with one end pulled to a spot; the other stays where it is. */
export const pullLineEnd = (
  mark: LineMark,
  index: number,
  to: PixelPoint,
  map: MarksMap,
): LineMark => {
  const pixels = markPixels(mark, map);
  const fixed = pixels?.[1 - index];

  if (!fixed) {
    return mark;
  }

  const moving = map.keepWithin(mark.anchor, levelWith(mark.shape, fixed, to));

  return placeAt(
    mark,
    inOrder(mark.shape, index === 0 ? [moving, fixed] : [fixed, moving]),
    map,
    mark.anchor,
  );
};
