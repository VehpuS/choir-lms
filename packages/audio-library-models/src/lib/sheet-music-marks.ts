import { take, uniqBy } from 'es-toolkit';

import type { SheetMusicLocation } from './source-sheet-music.ts';

/**
 * What a singer draws or writes on a score (sheet-music-marks). Marks belong to
 * the file, so they are kept by its location and not on a link to it, and are
 * placed in the music or on the page, never in pixels: a score is laid out
 * again whenever the zoom or the shown parts change.
 */

/** On a page: fractions of the page's width. On a staff: see `MarkAnchor`. */
export type MarkPoint = readonly [x: number, y: number];

/** What a mark is fixed to, and so what its points mean. */
export type MarkAnchor =
  /** A PDF page (0-based); x and y are fractions of the page's width. */
  | { kind: 'page'; page: number }
  /**
   * One staff of one part. x is a bar counted from 1 plus the fraction across
   * it (`12.5` is the middle of bar 12); y is in staff-line gaps below the
   * staff's top line, negative above it.
   */
  | { kind: 'staff'; partId: string; staff: number };

export type MarkBase = {
  id: string;
  anchor: MarkAnchor;
  /** `#rrggbb`. */
  color: string;
  createdAt: string;
};

export type StrokeMark = MarkBase & {
  kind: 'pen' | 'highlight';
  points: MarkPoint[];
  /** In pixels at a score's natural size, or on a page `MARK_PAGE_WIDTH` wide. */
  width: number;
};

export type TextMark = MarkBase & {
  kind: 'text';
  /** Where the first line's baseline starts. */
  at: MarkPoint;
  /** Letter height, in the same unit as a stroke's width. */
  size: number;
  text: string;
};

/** A pin that opens its text. */
export type CommentMark = MarkBase & {
  kind: 'comment';
  at: MarkPoint;
  text: string;
};

/** A straight line, or a hairpin that opens towards its loud end. */
export type MarkLineShape = 'line' | 'crescendo' | 'diminuendo';

export type LineMark = MarkBase & {
  kind: 'line';
  /** Its two ends; a hairpin's go from left to right. */
  points: MarkPoint[];
  shape: MarkLineShape;
  /** How thick a line is, or how far a hairpin opens, in a stroke's unit. */
  width: number;
};

export type MarkSymbol = 'breath' | 'accent';

/** A ready-made sign. */
export type SymbolMark = MarkBase & {
  /** Its middle. */
  at: MarkPoint;
  kind: 'symbol';
  size: number;
  symbol: MarkSymbol;
};

export type SheetMusicMark =
  | StrokeMark
  | TextMark
  | CommentMark
  | LineMark
  | SymbolMark;
export type SheetMusicMarkKind = SheetMusicMark['kind'];

/** Marks that share a slider and a remembered size. */
export type MarkStyleKey = SheetMusicMarkKind | 'hairpin';

/** All marks of one file, as they are stored and as a backup carries them. */
export type SheetMusicFileMarks = {
  location: SheetMusicLocation;
  marks: SheetMusicMark[];
};

/** The page width that stroke widths and text sizes are measured against. */
export const MARK_PAGE_WIDTH = 400;
export const MAX_MARKS_PER_FILE = 2000;
export const MAX_MARK_POINTS = 2000;
export const MAX_MARK_TEXT_LENGTH = 200;
export const MAX_MARK_COMMENT_LENGTH = 2000;

export type MarkSizeRange = { max: number; min: number };

/** What the width and text size sliders offer, and what a stored value is held to. */
export const MARK_SIZE_RANGES = {
  hairpin: { min: 6, max: 40 },
  highlight: { min: 6, max: 40 },
  line: { min: 1, max: 12 },
  pen: { min: 1, max: 12 },
  symbol: { min: 10, max: 40 },
  text: { min: 10, max: 32 },
} as const satisfies Record<string, MarkSizeRange>;

const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const WHITESPACE_RUN = /\s+/g;
const COORDINATE_DECIMALS = 10_000;

/** A color as marks store it; the browser's color picker gives the same. */
export const isMarkColor = (value: unknown): value is string =>
  typeof value === 'string' && COLOR_PATTERN.test(value);

const roundCoordinate = (value: number) =>
  Math.round(value * COORDINATE_DECIMALS) / COORDINATE_DECIMALS;

/** Rounds a point to what can be seen, so a stroke is stored short. */
export const roundMarkPoint = ([x, y]: MarkPoint): MarkPoint => [
  roundCoordinate(x),
  roundCoordinate(y),
];

export const clampMarkSize = (size: number, { max, min }: MarkSizeRange) =>
  Math.min(max, Math.max(min, size));

/** Which style a mark has: a hairpin's width is not a line's. */
export const markStyleKey = (
  mark: Pick<SheetMusicMark, 'kind'> & { shape?: MarkLineShape },
): MarkStyleKey =>
  mark.kind === 'line' && mark.shape !== 'line' ? 'hairpin' : mark.kind;

/** The size a mark of this style may have; undefined for a comment pin. */
export const markSizeRange = (key: MarkStyleKey): MarkSizeRange | undefined =>
  key === 'comment' ? undefined : MARK_SIZE_RANGES[key];

/** Trims a typed text or comment to what is kept; undefined when nothing is left. */
export const normalizeMarkText = (
  kind: 'comment' | 'text',
  value: string,
): string | undefined => {
  const limit =
    kind === 'comment' ? MAX_MARK_COMMENT_LENGTH : MAX_MARK_TEXT_LENGTH;
  // A text on the score is one line; a comment keeps its line breaks.
  const line = kind === 'text' ? value.replace(WHITESPACE_RUN, ' ') : value;
  const text = line.trim().slice(0, limit).trim();

  return text.length > 0 ? text : undefined;
};

/**
 * Adds marks to a file that may have some: a mark it already has, by id, stays
 * as it is here, so adding the same backup twice changes nothing.
 */
export const mergeSheetMusicMarks = (
  existing: readonly SheetMusicMark[],
  added: readonly SheetMusicMark[],
): SheetMusicMark[] =>
  take(
    uniqBy([...existing, ...added], (mark) => mark.id),
    MAX_MARKS_PER_FILE,
  );

export type SheetMusicMarkCounts = {
  comments: number;
  drawn: number;
  files: number;
  texts: number;
};

/** How much is marked, for the share and import sheets. */
export const countSheetMusicMarks = (
  files: readonly Pick<SheetMusicFileMarks, 'marks'>[],
): SheetMusicMarkCounts => {
  const marks = files.flatMap((file) => file.marks);
  const comments = marks.filter(({ kind }) => kind === 'comment').length;
  const texts = marks.filter(({ kind }) => kind === 'text').length;

  return {
    comments,
    drawn: marks.length - comments - texts,
    files: files.filter((file) => file.marks.length > 0).length,
    texts,
  };
};
