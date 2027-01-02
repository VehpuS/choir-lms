import { last, takeRight } from 'es-toolkit';

import {
  MAX_MARKS_PER_FILE,
  type MarkPoint,
  type SheetMusicMark,
} from './sheet-music-marks.ts';

const MAX_UNDO_STEPS = 100;

let createdCount = 0;

/** Unique across devices, since a backup brings marks from one to another. */
export const createSheetMusicMarkId = (): string => {
  createdCount += 1;

  return `mark-${Date.now().toString(36)}-${createdCount.toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
};

/** False where a file has no room for this many more marks. */
export const canAddSheetMusicMarks = (
  marks: readonly SheetMusicMark[],
  count = 1,
) => marks.length + count <= MAX_MARKS_PER_FILE;

/** All of them or, where they do not fit, none. */
export const addSheetMusicMarks = (
  marks: readonly SheetMusicMark[],
  added: readonly SheetMusicMark[],
): SheetMusicMark[] =>
  canAddSheetMusicMarks(marks, added.length)
    ? [...marks, ...added]
    : [...marks];

/** Puts each changed mark in the place of the one with its id. */
export const replaceSheetMusicMarks = (
  marks: readonly SheetMusicMark[],
  changed: readonly SheetMusicMark[],
): SheetMusicMark[] => {
  const byId = new Map(changed.map((mark) => [mark.id, mark]));

  return marks.map((mark) => byId.get(mark.id) ?? mark);
};

export const removeSheetMusicMarks = (
  marks: readonly SheetMusicMark[],
  ids: ReadonlySet<string>,
): SheetMusicMark[] => marks.filter(({ id }) => !ids.has(id));

/** The marks of one annotating session, with what `Undo` and `Redo` go to. */
export type MarkHistory = {
  future: readonly (readonly SheetMusicMark[])[];
  marks: readonly SheetMusicMark[];
  past: readonly (readonly SheetMusicMark[])[];
};

export const createMarkHistory = (
  marks: readonly SheetMusicMark[],
): MarkHistory => ({ future: [], marks, past: [] });

/** One undoable step. */
export const changeMarks = (
  history: MarkHistory,
  marks: readonly SheetMusicMark[],
): MarkHistory => ({
  future: [],
  marks,
  past: takeRight([...history.past, history.marks], MAX_UNDO_STEPS),
});

/** Carries on the last step (a slider still being dragged) without adding one. */
export const continueChange = (
  history: MarkHistory,
  marks: readonly SheetMusicMark[],
): MarkHistory => ({ ...history, marks });

export const undoMarks = (history: MarkHistory): MarkHistory => {
  const previous = last(history.past);

  return previous
    ? {
        future: [history.marks, ...history.future],
        marks: previous,
        past: history.past.slice(0, -1),
      }
    : history;
};

export const redoMarks = (history: MarkHistory): MarkHistory => {
  const [next, ...future] = history.future;

  return next
    ? { future, marks: next, past: [...history.past, history.marks] }
    : history;
};

const distanceToSegment = (
  [x, y]: MarkPoint,
  [ax, ay]: MarkPoint,
  [bx, by]: MarkPoint,
): number => {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSquared = dx * dx + dy * dy;
  const along =
    lengthSquared === 0
      ? 0
      : Math.min(
          1,
          Math.max(0, ((x - ax) * dx + (y - ay) * dy) / lengthSquared),
        );

  return Math.hypot(x - (ax + along * dx), y - (ay + along * dy));
};

/**
 * Drops the points of a stroke that lie within `tolerance` of the line without
 * them (Ramer-Douglas-Peucker), so a hand-drawn stroke is stored in a few dozen
 * points and looks the same. Works on a list instead of recursion: a long
 * scribble would otherwise go as deep as it has points.
 */
export const thinStroke = (
  points: readonly MarkPoint[],
  tolerance: number,
): MarkPoint[] => {
  if (points.length <= 2) {
    return [...points];
  }

  const kept = new Set([0, points.length - 1]);
  const spans: [number, number][] = [[0, points.length - 1]];

  for (let span = spans.pop(); span; span = spans.pop()) {
    const [from, to] = span;
    const start = points[from];
    const end = points[to];
    let farthest = -1;
    let distance = tolerance;

    for (let index = from + 1; index < to; index += 1) {
      const point = points[index];
      const away =
        point && start && end ? distanceToSegment(point, start, end) : 0;

      if (away > distance) {
        distance = away;
        farthest = index;
      }
    }

    if (farthest > 0) {
      kept.add(farthest);
      spans.push([from, farthest], [farthest, to]);
    }
  }

  return points.filter((_, index) => kept.has(index));
};
