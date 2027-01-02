import { take, uniqBy } from 'es-toolkit';

import { sheetMusicLocationKey } from './library-sheet-music.ts';
import {
  parseSheetMusicLocation,
  type SheetMusicLocation,
} from './source-sheet-music.ts';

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

type MarkBase = {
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

export type SheetMusicMark = StrokeMark | TextMark | CommentMark;
export type SheetMusicMarkKind = SheetMusicMark['kind'];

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
  highlight: { min: 6, max: 40 },
  pen: { min: 1, max: 12 },
  text: { min: 10, max: 32 },
} as const satisfies Record<string, MarkSizeRange>;

const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const WHITESPACE_RUN = /\s+/g;
const COORDINATE_DECIMALS = 10_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A color as marks store it; the browser's color picker gives the same. */
export const isMarkColor = (value: unknown): value is string =>
  typeof value === 'string' && COLOR_PATTERN.test(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

const roundCoordinate = (value: number) =>
  Math.round(value * COORDINATE_DECIMALS) / COORDINATE_DECIMALS;

/** Rounds a point to what can be seen, so a stroke is stored short. */
export const roundMarkPoint = ([x, y]: MarkPoint): MarkPoint => [
  roundCoordinate(x),
  roundCoordinate(y),
];

export const clampMarkSize = (size: number, { max, min }: MarkSizeRange) =>
  Math.min(max, Math.max(min, size));

/** The size a mark of this kind may have; undefined for a comment pin. */
export const markSizeRange = (
  kind: SheetMusicMarkKind,
): MarkSizeRange | undefined =>
  kind === 'comment' ? undefined : MARK_SIZE_RANGES[kind];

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

const parsePoint = (value: unknown): MarkPoint | null =>
  Array.isArray(value) && isFiniteNumber(value[0]) && isFiniteNumber(value[1])
    ? roundMarkPoint([value[0], value[1]])
    : null;

const isIndex = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const parseAnchor = (value: unknown): MarkAnchor | null => {
  if (!isRecord(value)) {
    return null;
  }

  if (value.kind === 'page' && isIndex(value.page)) {
    return { kind: 'page', page: value.page };
  }

  return value.kind === 'staff' &&
    isNonEmptyString(value.partId) &&
    isIndex(value.staff)
    ? { kind: 'staff', partId: value.partId, staff: value.staff }
    : null;
};

/** Reads one stored mark; `null` when it cannot be drawn. */
export const parseSheetMusicMark = (value: unknown): SheetMusicMark | null => {
  if (!isRecord(value)) {
    return null;
  }

  const anchor = parseAnchor(value.anchor);

  if (
    !anchor ||
    !isNonEmptyString(value.id) ||
    typeof value.color !== 'string' ||
    !COLOR_PATTERN.test(value.color)
  ) {
    return null;
  }

  const base: MarkBase = {
    id: value.id,
    anchor,
    color: value.color.toLowerCase(),
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
  };

  if (value.kind === 'pen' || value.kind === 'highlight') {
    const points = take(
      (Array.isArray(value.points) ? value.points : []).flatMap((point) => {
        const parsed = parsePoint(point);

        return parsed ? [parsed] : [];
      }),
      MAX_MARK_POINTS,
    );

    return points.length > 0 && isFiniteNumber(value.width)
      ? {
          ...base,
          kind: value.kind,
          points,
          width: clampMarkSize(value.width, MARK_SIZE_RANGES[value.kind]),
        }
      : null;
  }

  const at = parsePoint(value.at);

  if (!at || typeof value.text !== 'string') {
    return null;
  }

  if (value.kind === 'text') {
    const text = normalizeMarkText('text', value.text);

    return text && isFiniteNumber(value.size)
      ? {
          ...base,
          at,
          kind: 'text',
          size: clampMarkSize(value.size, MARK_SIZE_RANGES.text),
          text,
        }
      : null;
  }

  const text = normalizeMarkText('comment', value.text);

  return value.kind === 'comment' && text
    ? { ...base, at, kind: 'comment', text }
    : null;
};

/** Reads a stored list: unusable marks and repeated ids are dropped, the rest kept. */
export const parseSheetMusicMarks = (value: unknown): SheetMusicMark[] =>
  take(
    uniqBy(
      (Array.isArray(value) ? value : []).flatMap(
        (entry) => parseSheetMusicMark(entry) ?? [],
      ),
      (mark) => mark.id,
    ),
    MAX_MARKS_PER_FILE,
  );

/** Reads one file's marks; `null` without a usable location or any mark. */
export const parseSheetMusicFileMarks = (
  value: unknown,
): SheetMusicFileMarks | null => {
  const location = isRecord(value)
    ? parseSheetMusicLocation(value.location)
    : null;
  const marks = isRecord(value) ? parseSheetMusicMarks(value.marks) : [];

  return location && marks.length > 0 ? { location, marks } : null;
};

/** Reads a list of files' marks; a file listed twice has its marks put together. */
export const parseSheetMusicFileMarksList = (
  values: readonly unknown[],
): SheetMusicFileMarks[] =>
  values
    .flatMap((value) => parseSheetMusicFileMarks(value) ?? [])
    .reduce<SheetMusicFileMarks[]>((files, entry) => {
      const key = sheetMusicLocationKey(entry.location);
      const same = files.find(
        ({ location }) => sheetMusicLocationKey(location) === key,
      );

      if (!same) {
        return [...files, entry];
      }

      const marks = mergeSheetMusicMarks(same.marks, entry.marks);

      return files.map((file) => (file === same ? { ...file, marks } : file));
    }, []);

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
