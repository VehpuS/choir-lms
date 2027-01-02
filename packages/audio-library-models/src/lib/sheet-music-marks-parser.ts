import { take, uniqBy } from 'es-toolkit';

import { sheetMusicLocationKey } from './library-sheet-music.ts';
import {
  MARK_SIZE_RANGES,
  MAX_MARKS_PER_FILE,
  MAX_MARK_POINTS,
  clampMarkSize,
  isMarkColor,
  mergeSheetMusicMarks,
  normalizeMarkText,
  roundMarkPoint,
  type LineMark,
  type MarkAnchor,
  type MarkBase,
  type MarkLineShape,
  type MarkPoint,
  type MarkSymbol,
  type SheetMusicFileMarks,
  type SheetMusicMark,
} from './sheet-music-marks.ts';
import { parseSheetMusicLocation } from './source-sheet-music.ts';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

const isNonEmptyString = (value: unknown): value is string =>
  typeof value === 'string' && value.trim().length > 0;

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

const parsePoints = (value: unknown): MarkPoint[] =>
  take(
    (Array.isArray(value) ? value : []).flatMap((point) => {
      const parsed = parsePoint(point);

      return parsed ? [parsed] : [];
    }),
    MAX_MARK_POINTS,
  );

const isLineShape = (value: unknown): value is MarkLineShape =>
  value === 'line' || value === 'crescendo' || value === 'diminuendo';

const isSymbol = (value: unknown): value is MarkSymbol =>
  value === 'breath' || value === 'accent';

const LINE_END_COUNT = 2;

const parseLine = (
  base: MarkBase,
  value: Record<string, unknown>,
): LineMark | null => {
  const points = parsePoints(value.points);

  if (
    points.length !== LINE_END_COUNT ||
    !isLineShape(value.shape) ||
    !isFiniteNumber(value.width)
  ) {
    return null;
  }

  const key = value.shape === 'line' ? 'line' : 'hairpin';

  return {
    ...base,
    kind: 'line',
    points,
    shape: value.shape,
    width: clampMarkSize(value.width, MARK_SIZE_RANGES[key]),
  };
};

/** Reads one stored mark; `null` when it cannot be drawn. */
export const parseSheetMusicMark = (value: unknown): SheetMusicMark | null => {
  if (!isRecord(value)) {
    return null;
  }

  const anchor = parseAnchor(value.anchor);

  if (!anchor || !isNonEmptyString(value.id) || !isMarkColor(value.color)) {
    return null;
  }

  const base: MarkBase = {
    id: value.id,
    anchor,
    color: value.color.toLowerCase(),
    createdAt: typeof value.createdAt === 'string' ? value.createdAt : '',
  };

  if (value.kind === 'pen' || value.kind === 'highlight') {
    const points = parsePoints(value.points);

    return points.length > 0 && isFiniteNumber(value.width)
      ? {
          ...base,
          kind: value.kind,
          points,
          width: clampMarkSize(value.width, MARK_SIZE_RANGES[value.kind]),
        }
      : null;
  }

  if (value.kind === 'line') {
    return parseLine(base, value);
  }

  const at = parsePoint(value.at);

  if (!at) {
    return null;
  }

  if (value.kind === 'symbol') {
    return isSymbol(value.symbol) && isFiniteNumber(value.size)
      ? {
          ...base,
          at,
          kind: 'symbol',
          size: clampMarkSize(value.size, MARK_SIZE_RANGES.symbol),
          symbol: value.symbol,
        }
      : null;
  }

  if (typeof value.text !== 'string') {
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
