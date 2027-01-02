import {
  clampMarkSize,
  markSizeRange,
  markStyleKey,
  roundMarkPoint,
  type MarkAnchor,
  type MarkPoint,
  type SheetMusicMark,
} from '@org/audio-library-models';
import { last } from 'es-toolkit';

import type { MarksMap, PixelPoint } from './marks-map';

export type PixelBox = {
  height: number;
  width: number;
  x: number;
  y: number;
};

/** How wide a line of text is at a letter size, in pixels. */
export type MeasureText = (text: string, sizePx: number) => number;

export const COMMENT_PIN_RADIUS_PX = 12;
/** A finger this close to a thin stroke still touches it. */
const TOUCH_SLOP_PX = 11;
const BOX_PADDING_PX = 6;
const TEXT_DESCENT = 0.3;
// Without a canvas to measure on, letters average a bit over half their height.
const AVERAGE_LETTER_WIDTH = 0.58;
const MIN_SCALE = 0.1;

export const estimateTextWidth: MeasureText = (text, sizePx) =>
  text.length * sizePx * AVERAGE_LETTER_WIDTH;

const pointsOf = (mark: SheetMusicMark): readonly MarkPoint[] =>
  'points' in mark ? mark.points : [mark.at];

/** A mark's points in the content, or null while it is not shown. */
export const markPixels = (
  mark: SheetMusicMark,
  map: Pick<MarksMap, 'toPixel'>,
): PixelPoint[] | null => {
  const pixels = pointsOf(mark).map((point) => map.toPixel(mark.anchor, point));

  return pixels.every((pixel) => pixel !== null) ? pixels : null;
};

/** The frame around a mark, in the content's pixels. */
export const markBox = (
  mark: SheetMusicMark,
  map: MarksMap,
  measure: MeasureText = estimateTextWidth,
): PixelBox | null => {
  const pixels = markPixels(mark, map);
  const first = pixels?.[0];

  if (!pixels || !first) {
    return null;
  }

  if (mark.kind === 'comment') {
    const reach = COMMENT_PIN_RADIUS_PX + BOX_PADDING_PX;

    return {
      height: reach * 2,
      width: reach * 2,
      x: first.x - reach,
      y: first.y - reach,
    };
  }

  const unit = map.unitOf(mark.anchor);

  if (mark.kind === 'symbol') {
    const reach = (mark.size * unit) / 2 + BOX_PADDING_PX;

    return {
      height: reach * 2,
      width: reach * 2,
      x: first.x - reach,
      y: first.y - reach,
    };
  }

  if (mark.kind === 'text') {
    const size = mark.size * unit;

    return {
      height: size * (1 + TEXT_DESCENT) + BOX_PADDING_PX,
      width: measure(mark.text, size) + BOX_PADDING_PX * 2,
      x: first.x - BOX_PADDING_PX,
      y: first.y - size - BOX_PADDING_PX / 2,
    };
  }

  const reach = (mark.width * unit) / 2 + BOX_PADDING_PX;
  const xs = pixels.map(({ x }) => x);
  const ys = pixels.map(({ y }) => y);
  const x = Math.min(...xs) - reach;
  const y = Math.min(...ys) - reach;

  return {
    height: Math.max(...ys) + reach - y,
    width: Math.max(...xs) + reach - x,
    x,
    y,
  };
};

export const isInBox = ({ x, y }: PixelPoint, box: PixelBox, padding = 0) =>
  x >= box.x - padding &&
  x <= box.x + box.width + padding &&
  y >= box.y - padding &&
  y <= box.y + box.height + padding;

/** The box between two spots, whichever way it was dragged. */
export const boxBetween = (a: PixelPoint, b: PixelPoint): PixelBox => ({
  height: Math.abs(a.y - b.y),
  width: Math.abs(a.x - b.x),
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
});

const isOverlapping = (a: PixelBox, b: PixelBox) =>
  a.x < b.x + b.width &&
  a.x + a.width > b.x &&
  a.y < b.y + b.height &&
  a.y + a.height > b.y;

/** Every shown mark that a box touches. */
export const marksInBox = (
  marks: readonly SheetMusicMark[],
  box: PixelBox,
  map: MarksMap,
  measure: MeasureText = estimateTextWidth,
): SheetMusicMark[] =>
  marks.filter((mark) => {
    const frame = markBox(mark, map, measure);

    return frame !== null && isOverlapping(frame, box);
  });

const distanceToLine = (
  spot: PixelPoint,
  from: PixelPoint,
  to: PixelPoint,
): number => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = dx * dx + dy * dy;
  const along =
    length === 0
      ? 0
      : Math.min(
          1,
          Math.max(
            0,
            ((spot.x - from.x) * dx + (spot.y - from.y) * dy) / length,
          ),
        );

  return Math.hypot(
    spot.x - (from.x + along * dx),
    spot.y - (from.y + along * dy),
  );
};

const isTouching = (
  mark: SheetMusicMark,
  spot: PixelPoint,
  map: MarksMap,
  measure: MeasureText,
): boolean => {
  const box = markBox(mark, map, measure);

  if (!box || !isInBox(spot, box, TOUCH_SLOP_PX)) {
    return false;
  }

  if (!('points' in mark)) {
    return true;
  }

  const pixels = markPixels(mark, map) ?? [];
  const reach = Math.max(
    TOUCH_SLOP_PX,
    (mark.width * map.unitOf(mark.anchor)) / 2,
  );

  return pixels.some(
    (pixel, index) =>
      distanceToLine(spot, pixels[index - 1] ?? pixel, pixel) <= reach,
  );
};

/** Every mark under a spot, the one drawn last at the end. */
export const marksAt = (
  marks: readonly SheetMusicMark[],
  spot: PixelPoint,
  map: MarksMap,
  measure: MeasureText = estimateTextWidth,
): SheetMusicMark[] =>
  marks.filter((mark) => isTouching(mark, spot, map, measure));

/** The mark under a spot: the one drawn last when several are. */
export const markAt = (
  marks: readonly SheetMusicMark[],
  spot: PixelPoint,
  map: MarksMap,
  measure: MeasureText = estimateTextWidth,
): SheetMusicMark | undefined => last(marksAt(marks, spot, map, measure));

/** Puts a mark at new spots, held by whatever staff or page is there. */
export const placeAt = <Mark extends SheetMusicMark>(
  mark: Mark,
  pixels: readonly PixelPoint[],
  map: MarksMap,
  anchor: MarkAnchor,
): Mark => {
  const points = pixels.flatMap((pixel) => {
    const point = map.toPoint(anchor, pixel);

    return point ? [roundMarkPoint(point)] : [];
  });
  const [first] = points;

  if (!first || points.length !== pixels.length) {
    return mark;
  }

  return 'points' in mark
    ? { ...mark, anchor, points }
    : { ...mark, anchor, at: first };
};

/**
 * Moves a mark by a distance on screen. It then belongs to the staff or page
 * its middle landed on, and is shown and hidden with that one.
 */
export const moveMark = (
  mark: SheetMusicMark,
  by: PixelPoint,
  map: MarksMap,
  measure: MeasureText = estimateTextWidth,
): SheetMusicMark => {
  const pixels = markPixels(mark, map);
  const box = markBox(mark, map, measure);

  if (!pixels || !box) {
    return mark;
  }

  const anchor = map.anchorAt({
    x: box.x + box.width / 2 + by.x,
    y: box.y + box.height / 2 + by.y,
  });

  return anchor
    ? placeAt(
        mark,
        pixels.map(({ x, y }) => ({ x: x + by.x, y: y + by.y })),
        map,
        anchor,
      )
    : mark;
};

/**
 * Resizes a mark from its top left corner: a stroke's shape, keeping its width,
 * a text's letters or a symbol. A comment pin has one size.
 */
export const scaleMark = (
  mark: SheetMusicMark,
  scale: number,
  map: MarksMap,
): SheetMusicMark => {
  const factor = Math.max(MIN_SCALE, scale);
  const range = markSizeRange(markStyleKey(mark));

  if (mark.kind === 'comment' || !range) {
    return mark;
  }

  if (mark.kind === 'text' || mark.kind === 'symbol') {
    return {
      ...mark,
      size: clampMarkSize(Math.round(mark.size * factor), range),
    };
  }

  const pixels = markPixels(mark, map);

  if (!pixels) {
    return mark;
  }

  const left = Math.min(...pixels.map(({ x }) => x));
  const top = Math.min(...pixels.map(({ y }) => y));

  return placeAt(
    mark,
    pixels.map(({ x, y }) => ({
      x: left + (x - left) * factor,
      y: top + (y - top) * factor,
    })),
    map,
    mark.anchor,
  );
};
