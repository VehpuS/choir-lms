import type { SheetMusicMark } from '@org/audio-library-models';
import { partition } from 'es-toolkit';

import { appTheme } from '../../../utils/theme';
import {
  HIGHLIGHT_OPACITY,
  MARK_FONT_FAMILY,
  MARK_FONT_WEIGHT,
  strokePath,
} from '../marks/drawing/marks-svg';
import {
  COMMENT_PIN_RADIUS_PX,
  markPixels,
} from '../marks/placing/mark-geometry';
import type { PixelPoint } from '../marks/placing/marks-map';
import {
  ACCENT_PATH,
  ACCENT_STROKE_WIDTH,
  BREATH_PATH,
  HAIRPIN_STROKE_WIDTH,
  linePath,
} from '../marks/shapes/shape-svg';
import type { CopyContext, CopyPath, CopyRegion, MarkCut } from './copy-types';

const NUMBER_SIZE = 1.1;
// From a number's middle down to its baseline, in letter heights.
const NUMBER_BASELINE = 0.36;
const FULL_TURN = Math.PI * 2;

type PaintOptions = {
  context: CopyContext;
  createPath: (path: string) => CopyPath;
  /** A comment's number in the list, by mark id; without one its pin is left out. */
  numbers: ReadonlyMap<string, number>;
};

const strokeWith = (
  { context, createPath }: PaintOptions,
  path: string,
  options: {
    cap?: CopyContext['lineCap'];
    color: string;
    width: number;
  },
) => {
  context.lineCap = options.cap ?? 'round';
  context.lineJoin = 'round';
  context.lineWidth = options.width;
  context.strokeStyle = options.color;
  context.stroke(createPath(path));
};

const paintSymbol = (
  options: PaintOptions,
  mark: Extract<SheetMusicMark, { kind: 'symbol' }>,
  at: PixelPoint,
  unit: number,
) => {
  const { context, createPath } = options;
  const size = mark.size * unit;

  context.translate(at.x, at.y);
  context.scale(size, size);

  if (mark.symbol === 'breath') {
    context.fillStyle = mark.color;
    context.fill(createPath(BREATH_PATH));
  } else {
    strokeWith(options, ACCENT_PATH, {
      color: mark.color,
      width: ACCENT_STROKE_WIDTH,
    });
  }
};

/** On paper a pin can't be tapped, so it carries its number in the list. */
const paintNumber = (
  { context, numbers }: PaintOptions,
  { color, id }: SheetMusicMark,
  at: PixelPoint,
  unit: number,
) => {
  const number = numbers.get(id);

  if (number === undefined) {
    return;
  }

  const radius = COMMENT_PIN_RADIUS_PX * unit;
  const size = radius * NUMBER_SIZE;

  context.beginPath();
  context.arc(at.x, at.y, radius, 0, FULL_TURN);
  context.fillStyle = appTheme.colors.paper;
  context.fill();
  context.strokeStyle = color;
  context.lineWidth = 2 * unit;
  context.stroke();
  context.fillStyle = appTheme.colors.bg;
  context.font = `${MARK_FONT_WEIGHT} ${size}px ${MARK_FONT_FAMILY}`;
  context.textAlign = 'center';
  context.fillText(`${number}`, at.x, at.y + size * NUMBER_BASELINE);
};

const paintMark = (
  options: PaintOptions,
  mark: SheetMusicMark,
  pixels: readonly PixelPoint[],
  unit: number,
) => {
  const { context } = options;
  const [first, second] = pixels;

  if (!first) {
    return;
  }

  switch (mark.kind) {
    case 'comment':
      paintNumber(options, mark, first, unit);
      break;
    case 'highlight':
      context.globalAlpha = HIGHLIGHT_OPACITY;
      context.globalCompositeOperation = 'multiply';
      strokeWith(options, strokePath(pixels), {
        cap: second ? 'butt' : 'square',
        color: mark.color,
        width: mark.width * unit,
      });
      break;
    case 'line':
      if (second) {
        strokeWith(
          options,
          linePath(mark.shape, [first, second], mark.width * unit),
          {
            color: mark.color,
            width:
              (mark.shape === 'line' ? mark.width : HAIRPIN_STROKE_WIDTH) *
              unit,
          },
        );
      }
      break;
    case 'pen':
      strokeWith(options, strokePath(pixels), {
        color: mark.color,
        width: mark.width * unit,
      });
      break;
    case 'symbol':
      paintSymbol(options, mark, first, unit);
      break;
    case 'text':
      context.direction = 'ltr';
      context.textAlign = 'left';
      context.fillStyle = mark.color;
      context.font = `${MARK_FONT_WEIGHT} ${mark.size * unit}px ${MARK_FONT_FAMILY}`;
      context.fillText(mark.text, first.x, first.y);
      break;
  }
};

/** Keeps a mark that goes on in another row inside this one. */
const cutTo = (
  context: CopyContext,
  { left = 0, right }: MarkCut,
  size: { height: number; width: number },
) => {
  context.beginPath();
  context.rect(left, 0, (right ?? size.width) - left, size.height);
  context.clip();
};

/** Draws marks on a page's picture, the way they look in the viewer. */
export const paintMarks = (
  options: PaintOptions & {
    marks: readonly SheetMusicMark[];
    region: CopyRegion;
    size: { height: number; width: number };
  },
): void => {
  const { context, marks, region, size } = options;
  const [highlights, others] = partition(
    marks,
    ({ kind }) => kind === 'highlight',
  );

  [...highlights, ...others].forEach((mark) => {
    const cut = region.shareOf(mark);
    const pixels = cut && markPixels(mark, region.places);

    if (!cut || !pixels) {
      return;
    }

    context.save();
    cutTo(context, cut, size);
    paintMark(options, mark, pixels, region.places.unitOf(mark.anchor));
    context.restore();
  });
};
