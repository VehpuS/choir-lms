import { clamp, minBy } from 'es-toolkit';

import type { MarksMap } from './marks-map';

/** One drawn staff: whose it is, and its five lines' place at zoom 1, in pixels. */
export type ScoreStaff = {
  height: number;
  partId: string;
  /** Which of the part's staves, from 0 (a piano has two). */
  staff: number;
  top: number;
};

const STAFF_LINE_GAPS = 4;
/** Two staff lines apart at zoom 1, where a staff reports no height. */
const DEFAULT_LINE_GAP_PX = 10;

/**
 * Names each drawn staff by its part, top to bottom. When the parts' staves do
 * not add up to the staves drawn, a staff is named by its place instead, so
 * marks still hold, though they no longer follow a part.
 */
export const buildScoreStaves = (
  lines: readonly { height: number; y: number }[],
  parts: readonly { id: string; staffCount: number }[],
): ScoreStaff[] => {
  const owners = parts.flatMap(({ id, staffCount }) =>
    Array.from({ length: staffCount }, (_, staff) => ({ partId: id, staff })),
  );

  return lines.map((line, index) => ({
    height: line.height,
    top: line.y,
    ...((owners.length === lines.length ? owners[index] : undefined) ?? {
      partId: `staff:${index}`,
      staff: 0,
    }),
  }));
};

/**
 * Where each bar of a run starts, and where the run ends: `barCount + 1` edges
 * in pixels at zoom 1. A bar whose place is not known is put evenly between its
 * neighbours.
 */
export const fillBarEdges = (options: {
  barCount: number;
  firstBar: number;
  offsets: ReadonlyMap<number, number>;
  width: number;
}): number[] => {
  const { barCount, firstBar, offsets, width } = options;
  const known = Array.from({ length: barCount }, (_, index) =>
    offsets.get(firstBar + index),
  );
  const edges: number[] = [];

  for (let index = 0; index < barCount; index += 1) {
    const offset = known[index];

    if (offset !== undefined) {
      edges.push(offset);
      continue;
    }

    const nextKnown = known.findIndex(
      (value, later) => later > index && value !== undefined,
    );
    const nextEdge = nextKnown === -1 ? width : (known[nextKnown] ?? width);
    const nextIndex = nextKnown === -1 ? barCount : nextKnown;
    const previous = edges[index - 1];

    // Nothing before it: the run starts here.
    edges.push(
      previous === undefined
        ? 0
        : previous + (nextEdge - previous) / (nextIndex - index + 1),
    );
  }

  return [...edges, Math.max(width, edges[edges.length - 1] ?? 0)];
};

/**
 * Marks on a score. `barEdges` holds where each bar starts in the scrolled
 * content, in pixels at the current zoom, and after the last bar the end. A
 * place left of the first bar (the clef, the part names) counts on in first-bar
 * widths, so it is never lost.
 */
export const createScoreMarksMap = (options: {
  barEdges: readonly number[];
  height: number;
  staves: readonly ScoreStaff[];
  width: number;
  zoom: number;
}): MarksMap => {
  const { barEdges, height, staves, width, zoom } = options;
  const barCount = Math.max(0, barEdges.length - 1);
  const barAt = (index: number) => {
    const start = barEdges[index] ?? 0;

    return {
      start,
      width: Math.max(1, (barEdges[index + 1] ?? start) - start),
    };
  };
  const staffOf = (anchor: Parameters<MarksMap['unitOf']>[0]) =>
    anchor.kind === 'staff'
      ? staves.find(
          ({ partId, staff }) =>
            partId === anchor.partId && staff === anchor.staff,
        )
      : undefined;
  const gapOf = (staff: ScoreStaff) =>
    (staff.height > 0 ? staff.height / STAFF_LINE_GAPS : DEFAULT_LINE_GAP_PX) *
    zoom;

  return {
    height,
    width,
    anchorAt: ({ y }) => {
      const nearest =
        barCount > 0
          ? minBy([...staves], (staff) =>
              Math.abs(y - (staff.top + staff.height / 2) * zoom),
            )
          : undefined;

      return nearest
        ? { kind: 'staff', partId: nearest.partId, staff: nearest.staff }
        : null;
    },
    keepWithin: (_anchor, spot) => spot,
    toPixel: (anchor, [x, y]) => {
      const staff = staffOf(anchor);

      if (!staff || barCount === 0) {
        return null;
      }

      const index = clamp(Math.floor(x) - 1, 0, barCount - 1);
      const bar = barAt(index);

      return {
        x: bar.start + (x - 1 - index) * bar.width,
        y: staff.top * zoom + y * gapOf(staff),
      };
    },
    toPoint: (anchor, spot) => {
      const staff = staffOf(anchor);

      if (!staff || barCount === 0) {
        return null;
      }

      const next = barEdges.findIndex((edge) => edge > spot.x);
      const index = clamp((next === -1 ? barCount : next) - 1, 0, barCount - 1);
      const bar = barAt(index);

      return [
        index + 1 + (spot.x - bar.start) / bar.width,
        (spot.y - staff.top * zoom) / gapOf(staff),
      ];
    },
    unitOf: () => zoom,
  };
};
