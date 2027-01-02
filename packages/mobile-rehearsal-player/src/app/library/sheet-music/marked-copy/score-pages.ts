import { clamp, minBy, range } from 'es-toolkit';

import type { SheetMusicMark } from '@org/audio-library-models';

import {
  buildScoreStaves,
  type ScoreStaff,
} from '../marks/placing/score-marks-map';
import { OSMD_UNIT_PX } from '../renderers/bar-offsets';
import { planSegments, shouldSegment } from '../renderers/strip-segments';
import type { MarkCut, MarkPlaces } from './copy-types';

// A score laid out on paper: rows of bars ("systems") on pages. Everything is
// in pixels at zoom 1, in which two staff lines are ten apart.

/** One bar on paper, and how it was on screen, where its marks were made. */
export type PaperBar = {
  /** How much of its start the clef, key and time take. */
  lead: number;
  left: number;
  /** The same bar in the sideways strip on screen. */
  onScreen: { lead: number; width: number };
  width: number;
};

export type PaperSystem = {
  bars: readonly PaperBar[];
  /** Counted from 1. */
  firstBar: number;
  staves: readonly ScoreStaff[];
};

export type PaperPage = { systems: readonly PaperSystem[] };

// The slice of OpenSheetMusicDisplay's layout read here, in its own units.
type PaperMeasure = {
  PositionAndShape: {
    AbsolutePosition: { x: number };
    Size: { width: number };
  };
  beginInstructionsWidth?: number;
  minimumStaffEntriesWidth?: number;
};
type PaperRow = readonly (PaperMeasure | undefined)[] | undefined;
type PaperStaffLine = {
  PositionAndShape: { AbsolutePosition: { y: number } };
  StaffHeight: number;
};
export type PaperLayout = {
  MeasureList: readonly PaperRow[];
  MusicPages: readonly {
    MusicSystems: readonly {
      GraphicalMeasures: readonly PaperRow[];
      StaffLines: readonly PaperStaffLine[];
    }[];
  }[];
};

/** What a bar inside a row leaves before its first note. */
const PLAIN_LEAD_UNITS = 0.7;
/** What every bar leaves after its last note. */
const TAIL_UNITS = 0.7;

/** The bar as its visible staves have it; a hidden staff is not laid out. */
const laidOut = (row: PaperRow): PaperMeasure | undefined =>
  row?.find(
    (measure) => (measure?.PositionAndShape.AbsolutePosition.x ?? 0) > 0,
  );

/** The bars whose clef and key are drawn on screen: the first of each run. */
const firstBarsOnScreen = (barCount: number): ReadonlySet<number> =>
  new Set(
    shouldSegment(barCount)
      ? planSegments(barCount).map(({ firstBar }) => firstBar)
      : [1],
  );

const readBar = (options: {
  isFirstOnScreen: boolean;
  isFirstInRow: boolean;
  measure: PaperMeasure;
  /** The lead of the row's first bar: a clef and the key. */
  rowLead: number;
}): PaperBar => {
  const { isFirstInRow, isFirstOnScreen, measure, rowLead } = options;
  const lead = measure.beginInstructionsWidth ?? 0;
  // A row on paper starts with a clef that the bar did not have on screen, and
  // a run on screen starts with one that it may not have on paper.
  const leadOnScreen = isFirstOnScreen
    ? Math.max(lead, rowLead)
    : isFirstInRow
      ? PLAIN_LEAD_UNITS
      : lead;
  const notes = measure.minimumStaffEntriesWidth ?? 0;

  return {
    lead: lead * OSMD_UNIT_PX,
    left: measure.PositionAndShape.AbsolutePosition.x * OSMD_UNIT_PX,
    onScreen: {
      lead: leadOnScreen * OSMD_UNIT_PX,
      width: (leadOnScreen + notes + TAIL_UNITS) * OSMD_UNIT_PX,
    },
    width: measure.PositionAndShape.Size.width * OSMD_UNIT_PX,
  };
};

/** Bars of rest drawn as one sign share its room evenly. */
const shareRoom = (bar: PaperBar, count: number): PaperBar[] => {
  const room = bar.width - bar.lead;

  return range(count).map((index) => ({
    lead: index === 0 ? bar.lead : 0,
    left: bar.left + (index === 0 ? 0 : bar.lead + (room * index) / count),
    onScreen: {
      lead: index === 0 ? bar.onScreen.lead : 0,
      width: bar.onScreen.width / count,
    },
    width: room / count + (index === 0 ? bar.lead : 0),
  }));
};

/** Reads where every bar and staff of a score on paper is. */
export const readPaperPages = (
  layout: PaperLayout,
  visibleParts: readonly { id: string; staffCount: number }[],
): PaperPage[] => {
  const barCount = layout.MeasureList.length;
  const onScreenFirst = firstBarsOnScreen(barCount);
  const numbers = new Map<PaperMeasure, number>();

  layout.MeasureList.forEach((row, index) => {
    const measure = laidOut(row);

    if (measure) {
      numbers.set(measure, index + 1);
    }
  });

  const starts = [...numbers.values()];

  return layout.MusicPages.map(({ MusicSystems }) => ({
    systems: MusicSystems.flatMap(({ GraphicalMeasures, StaffLines }) => {
      const measures = GraphicalMeasures.flatMap(
        (row) => laidOut(row) ?? [],
      ).filter((measure) => numbers.has(measure));
      const [first] = measures;

      if (!first) {
        return [];
      }

      const rowLead = first.beginInstructionsWidth ?? 0;
      const bars = measures.flatMap((measure) => {
        const number = numbers.get(measure) ?? 1;
        const next = starts.find((start) => start > number) ?? barCount + 1;

        return shareRoom(
          readBar({
            isFirstInRow: measure === first,
            isFirstOnScreen: onScreenFirst.has(number),
            measure,
            rowLead,
          }),
          next - number,
        );
      });

      return [
        {
          bars,
          firstBar: numbers.get(first) ?? 1,
          staves: buildScoreStaves(
            StaffLines.map((line) => ({
              height: line.StaffHeight * OSMD_UNIT_PX,
              y: line.PositionAndShape.AbsolutePosition.y * OSMD_UNIT_PX,
            })),
            visibleParts,
          ),
        },
      ];
    }),
  }));
};

const STAFF_LINE_GAPS = 4;
const DEFAULT_LINE_GAP_PX = 10;

/** Where a place in a bar on screen is in the same bar on paper. */
const acrossBar = (
  { lead, left, onScreen, width }: PaperBar,
  fraction: number,
): number => {
  const beforeNotes = fraction * onScreen.width - onScreen.lead;
  const notes = onScreen.width - onScreen.lead;

  // The clef does not stretch with the row; the notes do.
  return beforeNotes <= 0 || notes <= 0
    ? left + lead + beforeNotes
    : left + lead + (beforeNotes / notes) * (width - lead);
};

const xInSystem = ({ bars, firstBar }: PaperSystem, x: number): number => {
  const index = Math.floor(x) - firstBar;
  const bar = bars[index];
  const [first] = bars;
  const last = bars[bars.length - 1];

  if (bar) {
    return acrossBar(bar, x - Math.floor(x));
  }

  if (!first || !last) {
    return 0;
  }

  // Outside the row, where a mark that runs over its end goes on unseen.
  return index < 0
    ? first.left + first.lead - (firstBar - x) * first.onScreen.width
    : last.left +
        last.width +
        (x - firstBar - bars.length) * last.onScreen.width;
};

/** Where marks go in one row, in pixels at `scale`. */
export const createSystemPlaces = (
  system: PaperSystem,
  scale: number,
): MarkPlaces => ({
  toPixel: (anchor, [x, y]) => {
    const staff =
      anchor.kind === 'staff' &&
      system.staves.find(
        ({ partId, staff: number }) =>
          partId === anchor.partId && number === anchor.staff,
      );

    if (!staff) {
      return null;
    }

    const gap =
      staff.height > 0 ? staff.height / STAFF_LINE_GAPS : DEFAULT_LINE_GAP_PX;

    return {
      x: xInSystem(system, x) * scale,
      y: (staff.top + y * gap) * scale,
    };
  },
  unitOf: () => scale,
});

/** A mark's share of a row, or null when it has none; `left` and `right` cut off the rest. */
export const shareOfSystem = (
  mark: SheetMusicMark,
  { bars, firstBar }: PaperSystem,
  barCount: number,
  scale: number,
): MarkCut | null => {
  const places = ('points' in mark ? mark.points : [mark.at]).map(([x]) =>
    clamp(Math.floor(x), 1, Math.max(1, barCount)),
  );
  const from = Math.min(...places);
  const to = Math.max(...places);
  const lastBar = firstBar + bars.length - 1;
  const [first] = bars;
  const last = bars[bars.length - 1];

  if (!first || !last || from > lastBar || to < firstBar) {
    return null;
  }

  return {
    ...(from < firstBar ? { left: (first.left + first.lead) * scale } : {}),
    ...(to > lastBar ? { right: (last.left + last.width) * scale } : {}),
  };
};

/** The page (0-based) that holds a bar, counted from 1. */
export const pageOfBar = (pages: readonly PaperPage[], bar: number): number =>
  minBy(
    pages.flatMap(({ systems }, page) =>
      systems.map(({ bars, firstBar }) => ({
        away: Math.max(firstBar - bar, bar - (firstBar + bars.length - 1), 0),
        page,
      })),
    ),
    ({ away }) => away,
  )?.page ?? 0;
