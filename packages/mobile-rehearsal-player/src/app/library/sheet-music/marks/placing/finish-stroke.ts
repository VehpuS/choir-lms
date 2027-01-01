import {
  MAX_MARK_POINTS,
  roundMarkPoint,
  thinStroke,
  type MarkAnchor,
  type MarkPoint,
} from '@org/audio-library-models';

import type { MarksMap, PixelPoint } from './marks-map';

// Less than this off the drawn line is not seen.
const THIN_TOLERANCE_PX = 0.7;

const thinToLimit = (
  points: readonly MarkPoint[],
  tolerance = THIN_TOLERANCE_PX,
): MarkPoint[] => {
  const thinned = thinStroke(points, tolerance);

  return thinned.length > MAX_MARK_POINTS
    ? thinToLimit(thinned, tolerance * 2)
    : thinned;
};

/**
 * A drawn stroke as it is stored: thinned, and fixed to the staff or page it
 * started on. Null where there is nothing to hold it.
 */
export const finishStroke = (
  pixels: readonly PixelPoint[],
  map: MarksMap,
): { anchor: MarkAnchor; points: MarkPoint[] } | null => {
  const [first] = pixels;
  const anchor = first ? map.anchorAt(first) : null;

  if (!anchor) {
    return null;
  }

  const thinned = thinToLimit(
    pixels.map((pixel) => {
      const { x, y } = map.keepWithin(anchor, pixel);

      return [x, y] as const;
    }),
  );
  const points = thinned.flatMap(([x, y]) => {
    const point = map.toPoint(anchor, { x, y });

    return point ? [roundMarkPoint(point)] : [];
  });

  return points.length > 0 ? { anchor, points } : null;
};
