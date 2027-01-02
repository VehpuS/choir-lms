import { MARK_PAGE_WIDTH } from '@org/audio-library-models';
import { clamp, minBy } from 'es-toolkit';

import type { PdfPageBox } from '../../renderers/pdf-layout-model';
import type { MarksMap, PixelPoint } from './marks-map';

const distanceToBox = ({ x, y }: PixelPoint, box: PdfPageBox): number =>
  Math.hypot(
    Math.max(box.left - x, 0, x - (box.left + box.width)),
    Math.max(box.top - y, 0, y - (box.top + box.height)),
  );

/**
 * Marks on a PDF's pages. Both axes are measured in page widths, so a mark
 * keeps its shape whatever the page's proportions.
 */
export const createPageMarksMap = (options: {
  boxes: readonly PdfPageBox[];
  height: number;
  width: number;
}): MarksMap => {
  const { boxes, height, width } = options;
  const boxOf = (anchor: Parameters<MarksMap['unitOf']>[0]) =>
    anchor.kind === 'page' ? boxes[anchor.page] : undefined;

  return {
    height,
    width,
    anchorAt: (spot) => {
      const nearest = minBy(
        boxes.map((box, page) => ({
          distance: distanceToBox(spot, box),
          page,
        })),
        ({ distance }) => distance,
      );

      return nearest ? { kind: 'page', page: nearest.page } : null;
    },
    keepWithin: (anchor, spot) => {
      const box = boxOf(anchor);

      return box
        ? {
            x: clamp(spot.x, box.left, box.left + box.width),
            y: clamp(spot.y, box.top, box.top + box.height),
          }
        : spot;
    },
    toPixel: (anchor, [x, y]) => {
      const box = boxOf(anchor);

      return box
        ? { x: box.left + x * box.width, y: box.top + y * box.width }
        : null;
    },
    toPoint: (anchor, { x, y }) => {
      const box = boxOf(anchor);

      return box && box.width > 0
        ? [(x - box.left) / box.width, (y - box.top) / box.width]
        : null;
    },
    unitOf: (anchor) => (boxOf(anchor)?.width ?? 0) / MARK_PAGE_WIDTH,
  };
};
