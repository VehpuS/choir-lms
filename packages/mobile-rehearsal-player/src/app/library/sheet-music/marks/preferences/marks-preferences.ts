import {
  clampMarkSize,
  isMarkColor,
  markSizeRange,
  type SheetMusicMarkKind,
} from '@org/audio-library-models';

import { markInks } from '../../../../utils/theme';

export type MarkStyle = {
  color: string;
  /** Width of a stroke or height of a text; a comment pin has one size. */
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
  tools: Record<SheetMusicMarkKind, MarkToolStyle>;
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

export const colorPresetsOf = (
  kind: SheetMusicMarkKind,
): readonly ColorPreset[] =>
  kind === 'highlight' ? HIGHLIGHT_COLORS : PEN_COLORS;

export const DEFAULT_MARKS_PREFERENCES: MarksPreferences = {
  isHidden: false,
  tools: {
    comment: { color: markInks.pen.blue },
    highlight: { color: markInks.highlight.yellow, size: 18 },
    pen: { color: markInks.pen.red, size: 2.6 },
    text: { color: markInks.pen.red, size: 15 },
  },
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const parseToolStyle = (
  kind: SheetMusicMarkKind,
  value: unknown,
): MarkToolStyle => {
  const fallback = DEFAULT_MARKS_PREFERENCES.tools[kind];
  const range = markSizeRange(kind);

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
    tools: {
      comment: parseToolStyle('comment', tools.comment),
      highlight: parseToolStyle('highlight', tools.highlight),
      pen: parseToolStyle('pen', tools.pen),
      text: parseToolStyle('text', tools.text),
    },
  };
};

/** The tool with another color or size; a color outside the presets is kept beside them. */
export const withToolStyle = (
  preferences: MarksPreferences,
  kind: SheetMusicMarkKind,
  change: Partial<MarkStyle>,
): MarksPreferences => {
  const isPicked =
    change.color !== undefined &&
    !colorPresetsOf(kind).some(({ color }) => color === change.color);

  return {
    ...preferences,
    tools: {
      ...preferences.tools,
      [kind]: {
        ...preferences.tools[kind],
        ...change,
        ...(isPicked ? { pickedColor: change.color } : {}),
      },
    },
  };
};
