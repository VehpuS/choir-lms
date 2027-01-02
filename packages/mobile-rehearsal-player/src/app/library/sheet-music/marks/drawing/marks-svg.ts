import type { SheetMusicMark } from '@org/audio-library-models';
import { partition } from 'es-toolkit';

import { appTheme } from '../../../../utils/theme';
import {
  COMMENT_PIN_RADIUS_PX,
  markBox,
  markPixels,
  type MeasureText,
  type PixelBox,
} from '../placing/mark-geometry';
import type { MarksMap, PixelPoint } from '../placing/marks-map';
import { drawLineShape, drawSymbol } from '../shapes/shape-svg';

/** Set on the element that holds the marks. */
export const MARKS_LAYER_ATTRIBUTE = 'data-marks-layer';
export const MARK_ID_ATTRIBUTE = 'data-mark-id';
export const MARK_FONT_FAMILY = 'Inter, system-ui, sans-serif';
export const MARK_FONT_WEIGHT = 600;
export const RESIZE_HANDLE_RADIUS_PX = 7;

export const HIGHLIGHT_OPACITY = 0.55;
const RING_RADIUS_PX = COMMENT_PIN_RADIUS_PX + 9;
const SELECTION_BOX_OPACITY = 0.12;
const PIN_TOUCH_RADIUS_PX = 22;
const PIN_ICON_SIZE = 256;
const PIN_ICON_SCALE = 1.3;
// Phosphor's `ChatCircleText`, drawn in white on the pin.
const PIN_ICON_PATH =
  'M168,112a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,112Zm-8,24H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm72-8A104,104,0,0,1,79.12,219.82L45.07,231.17a16,16,0,0,1-20.24-20.24l11.35-34.05A104,104,0,1,1,232,128Zm-16,0A88,88,0,1,0,51.81,172.06a8,8,0,0,1,.66,6.54L40,216,77.4,203.53a7.85,7.85,0,0,1,2.53-.42,8,8,0,0,1,4,1.08A88,88,0,0,0,216,128Z';
const SPECIAL_CHARACTERS = /[&<>"']/g;
const PIXEL_DECIMALS = 10;

/** What people typed goes into markup, so every special character is spelled out. */
export const escapeMarkup = (text: string): string =>
  text.replace(
    SPECIAL_CHARACTERS,
    (character) => `&#${character.charCodeAt(0)};`,
  );

const round = (value: number) =>
  Math.round(value * PIXEL_DECIMALS) / PIXEL_DECIMALS;

const spell = ({ x, y }: PixelPoint) => `${round(x)} ${round(y)}`;

const middleOf = (a: PixelPoint, b: PixelPoint): PixelPoint => ({
  x: (a.x + b.x) / 2,
  y: (a.y + b.y) / 2,
});

/** A smooth path through a stroke's points; a single point is a dot. */
export const strokePath = (pixels: readonly PixelPoint[]): string => {
  const [first, ...rest] = pixels;
  const end = rest.at(-1);

  if (!first) {
    return '';
  }

  if (!end) {
    return `M${spell(first)}h0.1`;
  }

  // Curves bend at the points and join halfway between them.
  const curves = rest
    .slice(0, -1)
    .map(
      (pixel, index) =>
        `Q${spell(pixel)} ${spell(middleOf(pixel, rest[index + 1] ?? pixel))}`,
    );

  return `M${spell(first)}${curves.join('')}L${spell(end)}`;
};

const drawLine = (options: {
  cap: 'butt' | 'round' | 'square';
  color: string;
  pixels: readonly PixelPoint[];
  widthPx: number;
}): string =>
  `<path d="${strokePath(options.pixels)}" fill="none" stroke="${escapeMarkup(options.color)}" stroke-width="${round(options.widthPx)}" stroke-linecap="${options.cap}" stroke-linejoin="round"/>`;

/**
 * A highlight in a drawing of its own, just big enough for it. Multiplying with
 * what is under it keeps the notes black, and a browser blends one small
 * drawing far more cheaply than one as long as the score.
 */
const drawHighlight = (
  color: string,
  widthPx: number,
  pixels: readonly PixelPoint[],
): string => {
  const reach = widthPx / 2 + 1;
  const xs = pixels.map(({ x }) => x);
  const ys = pixels.map(({ y }) => y);
  const left = round(Math.min(...xs) - reach);
  const top = round(Math.min(...ys) - reach);
  const width = round(Math.max(...xs) + reach - left);
  const height = round(Math.max(...ys) + reach - top);

  return `<svg width="${width}" height="${height}" viewBox="${left} ${top} ${width} ${height}" style="position:absolute;left:${left}px;top:${top}px;z-index:1;opacity:${HIGHLIGHT_OPACITY};mix-blend-mode:multiply">${drawLine(
    {
      // A tap leaves a square; a line ends where the finger did.
      cap: pixels.length === 1 ? 'square' : 'butt',
      color,
      pixels,
      widthPx,
    },
  )}</svg>`;
};

// Above this a pin is light enough for a dark icon (relative luminance, sRGB).
const LIGHT_PIN_LUMINANCE = 0.4;

const isLightColor = (color: string): boolean => {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map(
    (start) => (parseInt(color.slice(start, start + 2), 16) / 255) ** 2.2,
  );

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > LIGHT_PIN_LUMINANCE;
};

const drawPin = ({ x, y }: PixelPoint, color: string): string => {
  const size = COMMENT_PIN_RADIUS_PX * PIN_ICON_SCALE;

  const { bg, paper } = appTheme.colors;
  const isLight = isLightColor(color);

  return `<circle cx="${round(x)}" cy="${round(y)}" r="${COMMENT_PIN_RADIUS_PX}" fill="${escapeMarkup(color)}" stroke="${isLight ? bg : paper}" stroke-width="1.5"/><path d="${PIN_ICON_PATH}" fill="${isLight ? bg : paper}" transform="translate(${round(x - size / 2)} ${round(y - size / 2)}) scale(${size / PIN_ICON_SIZE})"/>`;
};

/** One mark's drawing, or nothing while its staff or page is not shown. */
const drawMark = (
  mark: SheetMusicMark,
  map: MarksMap,
  canOpenComments: boolean,
): string => {
  const pixels = markPixels(mark, map);
  const first = pixels?.[0];

  if (!pixels || !first) {
    return '';
  }

  const unit = map.unitOf(mark.anchor);

  if (mark.kind === 'highlight') {
    return drawHighlight(mark.color, mark.width * unit, pixels);
  }

  if (mark.kind === 'line') {
    const second = pixels[1];

    return second
      ? drawLineShape({
          color: escapeMarkup(mark.color),
          ends: [first, second],
          shape: mark.shape,
          unit,
          width: mark.width,
        })
      : '';
  }

  if (mark.kind === 'symbol') {
    return drawSymbol({
      at: first,
      color: escapeMarkup(mark.color),
      sizePx: mark.size * unit,
      symbol: mark.symbol,
    });
  }

  // The one stroke left is a pen's.
  if ('points' in mark) {
    return drawLine({
      cap: 'round',
      color: mark.color,
      pixels,
      widthPx: mark.width * unit,
    });
  }

  if (mark.kind === 'text') {
    return `<text x="${round(first.x)}" y="${round(first.y)}" fill="${escapeMarkup(mark.color)}" font-family="${MARK_FONT_FAMILY}" font-size="${round(mark.size * unit)}" font-weight="${MARK_FONT_WEIGHT}">${escapeMarkup(mark.text)}</text>`;
  }

  const pin = drawPin(first, mark.color);

  // While reading, a pin is a button; nothing else of the marks takes a tap.
  return canOpenComments
    ? `<g ${MARK_ID_ATTRIBUTE}="${escapeMarkup(mark.id)}" role="button" tabindex="0" aria-label="${escapeMarkup(`Comment: ${mark.text}`)}" style="pointer-events:auto;cursor:pointer"><circle cx="${round(first.x)}" cy="${round(first.y)}" r="${PIN_TOUCH_RADIUS_PX}" fill="transparent"/>${pin}</g>`
    : `<g>${pin}</g>`;
};

/** The layer's one big drawing, which holds everything but the highlights. */
const wrapMarks = (
  size: { height: number; width: number },
  body: string,
): string =>
  `<svg width="${Math.floor(size.width)}" height="${Math.floor(size.height)}" style="position:absolute;left:0;top:0;z-index:2;overflow:hidden">${body}</svg>`;

/** A stroke still being drawn, from where the pointer has been. */
export const drawLiveStroke = (options: {
  color: string;
  height: number;
  kind: 'highlight' | 'pen';
  pixels: readonly PixelPoint[];
  width: number;
  widthPx: number;
}): string =>
  options.kind === 'highlight'
    ? drawHighlight(options.color, options.widthPx, options.pixels)
    : wrapMarks(options, drawLine({ ...options, cap: 'round' }));

/** A mark still being put down, like a line that follows the finger. */
export const drawLiveMark = (options: {
  height: number;
  map: MarksMap;
  mark: SheetMusicMark;
  width: number;
}): string => wrapMarks(options, drawMark(options.mark, options.map, false));

/** The corner that resizes the selected mark. */
export const resizeHandleOf = (box: PixelBox): PixelPoint => ({
  x: box.x + box.width,
  y: box.y + box.height,
});

/** Where a selected mark is pulled: a line's two ends, or the corner of its frame. */
export const handlesOf = (
  mark: SheetMusicMark,
  box: PixelBox,
  map: MarksMap,
): readonly PixelPoint[] => {
  if (mark.kind === 'comment') {
    return [];
  }

  return mark.kind === 'line'
    ? (markPixels(mark, map) ?? [])
    : [resizeHandleOf(box)];
};

/** The frame around a selected mark; the only one has handles where it can be resized. */
export const drawSelection = (
  mark: SheetMusicMark,
  map: MarksMap,
  hasHandles: boolean,
  measure?: MeasureText,
): string => {
  const box = markBox(mark, map, measure);

  if (!box) {
    return '';
  }

  const color = appTheme.colors.accentRamp[600];
  const handles = (hasHandles ? handlesOf(mark, box, map) : []).map(
    ({ x, y }) =>
      `<circle cx="${round(x)}" cy="${round(y)}" r="${RESIZE_HANDLE_RADIUS_PX}" fill="${appTheme.colors.paper}" stroke="${color}" stroke-width="2"/>`,
  );

  return `<rect x="${round(box.x)}" y="${round(box.y)}" width="${round(box.width)}" height="${round(box.height)}" rx="4" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="5 4"/>${handles.join('')}`;
};

/** The box dragged around the marks to select. */
export const drawSelectionBox = (options: {
  box: PixelBox;
  height: number;
  width: number;
}): string => {
  const { box } = options;
  const color = appTheme.colors.accentRamp[600];

  return wrapMarks(
    options,
    `<rect x="${round(box.x)}" y="${round(box.y)}" width="${round(box.width)}" height="${round(box.height)}" fill="${color}" fill-opacity="${SELECTION_BOX_OPACITY}" stroke="${color}" stroke-width="1.5"/>`,
  );
};

/** A ring around a mark that was jumped to. */
const drawRing = (mark: SheetMusicMark, map: MarksMap): string => {
  const first = markPixels(mark, map)?.[0];

  return first
    ? `<circle cx="${round(first.x)}" cy="${round(first.y)}" r="${RING_RADIUS_PX}" fill="none" stroke="${appTheme.colors.accentRamp[600]}" stroke-width="4"/>`
    : '';
};

/** All marks, and the frames of the selected ones on top. */
export const drawMarks = (options: {
  /** Comment pins open when tapped. */
  canOpenComments: boolean;
  hasHandles?: boolean;
  height: number;
  map: MarksMap;
  marks: readonly SheetMusicMark[];
  measure?: MeasureText;
  /** The mark with a ring around it. */
  ringedId?: string;
  selectedIds?: readonly string[];
  width: number;
}): string => {
  const {
    canOpenComments,
    hasHandles = false,
    map,
    marks,
    measure,
    ringedId,
    selectedIds = [],
  } = options;
  const frames = marks
    .filter(({ id }) => selectedIds.includes(id))
    .map((mark) => drawSelection(mark, map, hasHandles, measure));
  const rings = marks
    .filter(({ id }) => id === ringedId)
    .map((mark) => drawRing(mark, map));
  const [highlights, others] = partition(
    marks,
    ({ kind }) => kind === 'highlight',
  );
  const draw = (mark: SheetMusicMark) => drawMark(mark, map, canOpenComments);

  return `${highlights.map(draw).join('')}${wrapMarks(
    options,
    [...others.map(draw), ...frames, ...rings].join(''),
  )}`;
};
