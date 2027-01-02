import type { MarksMap } from '../marks/placing/marks-map';

/** The bar in the middle of a scrolled score, counted from 1. */
export const barInView = (
  map: Pick<MarksMap, 'anchorAt' | 'toPoint' | 'width'>,
  { clientWidth, scrollLeft }: { clientWidth: number; scrollLeft: number },
): number => {
  // A short score ends before the middle of a wide screen.
  const spot = { x: Math.min(scrollLeft + clientWidth / 2, map.width), y: 0 };
  const anchor = map.anchorAt(spot);
  const [x] = (anchor && map.toPoint(anchor, spot)) ?? [1];

  return Math.max(1, Math.floor(x));
};
