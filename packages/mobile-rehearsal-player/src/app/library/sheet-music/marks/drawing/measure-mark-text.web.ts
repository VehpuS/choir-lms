import type { MeasureText } from '../placing/mark-geometry';
import { estimateTextWidth } from '../placing/mark-geometry';
import { MARK_FONT_FAMILY, MARK_FONT_WEIGHT } from './marks-svg';

type TextContext = {
  font: string;
  measureText(text: string): { width: number };
};
type CanvasDocument = {
  createElement(tag: 'canvas'): { getContext(kind: '2d'): TextContext | null };
};

/** Measures texts as the browser draws them, so a frame fits its text. */
export const createTextMeasure = (document: unknown): MeasureText => {
  const context = (document as CanvasDocument)
    .createElement('canvas')
    .getContext('2d');

  return context
    ? (text, sizePx) => {
        context.font = `${MARK_FONT_WEIGHT} ${sizePx}px ${MARK_FONT_FAMILY}`;

        return context.measureText(text).width;
      }
    : estimateTextWidth;
};
