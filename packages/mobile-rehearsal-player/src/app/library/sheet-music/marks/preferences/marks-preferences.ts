import {
  clampMarkSize,
  isMarkColor,
  markSizeRange,
  type MarkStyleKey,
} from '@org/audio-library-models';

import { markInks } from '../../../../utils/theme';
import type { MarkShape } from '../marks-tools';
import { SHAPE_STYLE_KEYS, isMarkShape } from '../shapes/mark-shapes';

export type MarkStyle = {
  color: string;
  /** Width of a stroke, height of a text, size of a symbol; a comment pin has one size. */
  size?: number;
};

export type MarkToolStyle = MarkStyle & {
  /** The last color picked outside the presets, kept on the picker's button. */
  pickedColor?: string;
};

/** What annotating remembers on this device. */
export type MarksPreferences = {
  /** Marks are left out while reading. */
  isHidden: boolean;
  /** What the `Lines and symbols` tool was last used for. */
  shape: MarkShape;
  tools: Record<MarkStyleKey, MarkToolStyle>;
};

export type ColorPreset = { color: string; label: string };

const PEN_COLORS: readonly ColorPreset[] = [
  { color: markInks.pen.red, label: 'Red' },
  { color: markInks.pen.blue, label: 'Blue' },
  { color: markInks.pen.green, label: 'Green' },
  { color: markInks.pen.orange, label: 'Orange' },
  { color: markInks.pen.black, label: 'Black' },
];
const HIGHLIGHT_COLORS: readonly ColorPreset[] = [
  { color: markInks.highlight.yellow, label: 'Yellow' },
  { color: markInks.highlight.green, label: 'Green' },
  { color: markInks.highlight.pink, label: 'Pink' },
  { color: markInks.highlight.blue, label: 'Blue' },
  { color: markInks.highlight.orange, label: 'Orange' },
];

export const colorPresetsOf = (key: MarkStyleKey): readonly ColorPreset[] =>
  key === 'highlight' ? HIGHLIGHT_COLORS : PEN_COLORS;

export const DEFAULT_MARKS_PREFERENCES: MarksPreferences = {
  isHidden: false,
  shape: 'line',
  tools: {
    comment: { color: markInks.pen.blue },
    hairpin: { color: markInks.pen.red, size: 14 },
    highlight: { color: markInks.highlight.yellow, size: 18 },
    line: { color: markInks.pen.red, size: 2.6 },
    pen: { color: markInks.pen.red, size: 2.6 },
    symbol: { color: markInks.pen.red, size: 18 },
    text: { color: markInks.pen.red, size: 15 },
  },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const parseToolStyle = (key: MarkStyleKey, value: unknown): MarkToolStyle => {
  const fallback = DEFAULT_MARKS_PREFERENCES.tools[key];
  const range = markSizeRange(key);

  if (!isRecord(value)) {
    return fallback;
  }

  return {
    color: isMarkColor(value.color) ? value.color : fallback.color,
    ...(isMarkColor(value.pickedColor)
      ? { pickedColor: value.pickedColor }
      : {}),
    ...(range
      ? {
          size:
            typeof value.size === 'number' && Number.isFinite(value.size)
              ? clampMarkSize(value.size, range)
              : fallback.size,
        }
      : {}),
  };
};

/** Reads stored preferences; whatever is missing or damaged is as at the start. */
export const parseMarksPreferences = (value: unknown): MarksPreferences => {
  const stored = isRecord(value) ? value : {};
  const tools = isRecord(stored.tools) ? stored.tools : {};

  return {
    isHidden: stored.isHidden === true,
    shape: isMarkShape(stored.shape)
      ? stored.shape
      : DEFAULT_MARKS_PREFERENCES.shape,
    tools: {
      comment: parseToolStyle('comment', tools.comment),
      hairpin: parseToolStyle('hairpin', tools.hairpin),
      highlight: parseToolStyle('highlight', tools.highlight),
      line: parseToolStyle('line', tools.line),
      pen: parseToolStyle('pen', tools.pen),
      symbol: parseToolStyle('symbol', tools.symbol),
      text: parseToolStyle('text', tools.text),
    },
  };
};

/** What a new color applies to: lines, hairpins and symbols are one tool. */
const sharesColorWith = (key: MarkStyleKey): readonly MarkStyleKey[] =>
  SHAPE_STYLE_KEYS.some((shared) => shared === key) ? SHAPE_STYLE_KEYS : [key];

/** The tool with another color or size; a color outside the presets is kept beside them. */
export const withToolStyle = (
  preferences: MarksPreferences,
  key: MarkStyleKey,
  { color, size }: Partial<MarkStyle>,
): MarksPreferences => {
  const isPicked =
    color !== undefined &&
    !colorPresetsOf(key).some((preset) => preset.color === color);
  const tools = { ...preferences.tools };

  if (color !== undefined) {
    sharesColorWith(key).forEach((shared) => {
      tools[shared] = {
        ...tools[shared],
        color,
        ...(isPicked ? { pickedColor: color } : {}),
      };
    });
  }

  if (size !== undefined) {
    tools[key] = { ...tools[key], size };
  }

  return { ...preferences, tools };
};
