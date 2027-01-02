import type { LineMark, MarkSymbol } from '@org/audio-library-models';

import type { PixelPoint } from '../placing/marks-map';

/** How thick a hairpin's two lines are, whatever it opens to. */
export const HAIRPIN_STROKE_WIDTH = 2;

/** A comma one unit high around its middle, filled. */
export const BREATH_PATH =
  'M0-.5a.24.24 0 0 1 .26.25C.26.1.1.38-.16.52l-.05-.07C-.04.32.05.18.05 0A.25.25 0 1 1 0-.5Z';
/** A wedge one unit wide around its middle, drawn as a line. */
export const ACCENT_PATH = 'M-.48-.27 .48 0-.48.27';
export const ACCENT_STROKE_WIDTH = 0.11;

const PIXEL_DECIMALS = 10;

const round = (value: number) =>
  Math.round(value * PIXEL_DECIMALS) / PIXEL_DECIMALS;

const spell = ({ x, y }: PixelPoint) => `${round(x)} ${round(y)}`;

/** A line, or a hairpin closed at its quiet end and `openingPx` wide at the loud one. */
export const linePath = (
  shape: LineMark['shape'],
  [from, to]: readonly [PixelPoint, PixelPoint],
  openingPx: number,
): string => {
  if (shape === 'line') {
    return `M${spell(from)}L${spell(to)}`;
  }

  const [tip, loud] = shape === 'crescendo' ? [from, to] : [to, from];
  const reach = openingPx / 2;

  return `M${spell({ x: loud.x, y: loud.y - reach })}L${spell(tip)}L${spell({ x: loud.x, y: loud.y + reach })}`;
};

/** `color` is already safe to put in markup. */
export const drawLineShape = (options: {
  color: string;
  ends: readonly [PixelPoint, PixelPoint];
  shape: LineMark['shape'];
  unit: number;
  width: number;
}): string => {
  const { color, ends, shape, unit, width } = options;
  const thickness = (shape === 'line' ? width : HAIRPIN_STROKE_WIDTH) * unit;

  return `<path d="${linePath(shape, ends, width * unit)}" fill="none" stroke="${color}" stroke-width="${round(thickness)}" stroke-linecap="round" stroke-linejoin="round"/>`;
};

/** `color` is already safe to put in markup. */
export const drawSymbol = (options: {
  at: PixelPoint;
  color: string;
  sizePx: number;
  symbol: MarkSymbol;
}): string => {
  const { at, color, sizePx, symbol } = options;
  const shape =
    symbol === 'breath'
      ? `<path d="${BREATH_PATH}" fill="${color}"/>`
      : `<path d="${ACCENT_PATH}" fill="none" stroke="${color}" stroke-width="${ACCENT_STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round"/>`;

  return `<g transform="translate(${spell(at)}) scale(${round(sizePx)})">${shape}</g>`;
};
