import type { ItemIntro } from './item-intro.ts';
import { isRawRecord } from './library-bundle-entities.ts';
import type {
  LibraryBundleComposite,
  LibraryBundleLoop,
  LibraryBundleSource,
} from './library-bundle.ts';
import type { SheetMusicFileMarks } from './sheet-music-marks.ts';

/**
 * Counts what was dropped inside an entry that was kept. The field parsers
 * drop an unreadable marker, lyrics or link rather than failing its track, so
 * without this count a hand-written file loses them silently.
 */

type RawRecord = Record<string, unknown>;

/**
 * Parses a list and remembers which raw entry each result came from, so the
 * details dropped inside the entries that end up kept can be counted.
 */
export const parseWithRaw = <Entry extends object>(
  rawEntries: readonly unknown[],
  parse: (value: unknown) => Entry | null,
) => {
  const rawByEntry = new Map<Entry, RawRecord>();

  for (const raw of rawEntries) {
    const entry = parse(raw);

    if (entry !== null && isRawRecord(raw)) {
      rawByEntry.set(entry, raw);
    }
  }

  return {
    entries: [...rawByEntry.keys()],
    countDetails: (
      kept: readonly Entry[],
      count: (raw: RawRecord, entry: Entry) => number,
    ) =>
      kept.reduce(
        (total, entry) => total + count(rawByEntry.get(entry) ?? {}, entry),
        0,
      ),
  };
};

const isMissing = (value: unknown) => value === undefined || value === null;

/** A list loses the items that are not kept; anything else in its place is one detail. */
const countListLoss = (raw: unknown, kept: readonly unknown[] | undefined) => {
  if (isMissing(raw)) {
    return 0;
  }

  return Array.isArray(raw) ? raw.length - (kept?.length ?? 0) : 1;
};

const countValueLoss = (raw: unknown, kept: unknown) =>
  !isMissing(raw) && kept === undefined ? 1 : 0;

/** Each part of an intro is read on its own, so each one counts. */
const countIntroLoss = (raw: unknown, kept: ItemIntro | undefined) => {
  if (isMissing(raw)) {
    return 0;
  }

  if (typeof raw !== 'object' || Array.isArray(raw)) {
    return 1;
  }

  const intro = raw as RawRecord;

  return (
    countValueLoss(intro.leadIn, kept?.leadIn) +
    countValueLoss(intro.tempo, kept?.tempo) +
    countValueLoss(intro.tone, kept?.tone) +
    // No trim is stored as no field, so a zero loses nothing.
    (intro.trimStartMs === 0
      ? 0
      : countValueLoss(intro.trimStartMs, kept?.trimStartMs))
  );
};

export const countDroppedSourceDetails = (
  raw: RawRecord,
  kept: LibraryBundleSource,
): number =>
  countListLoss(raw.markers, kept.markers) +
  countListLoss(raw.sheetMusic, kept.sheetMusic) +
  countListLoss(raw.originalLinks, kept.originalLinks) +
  countValueLoss(raw.lyrics, kept.lyrics) +
  countIntroLoss(raw.intro, kept.intro);

export const countDroppedLoopDetails = (
  raw: RawRecord,
  kept: LibraryBundleLoop,
): number => countIntroLoss(raw.intro, kept.intro);

export const countDroppedCompositeDetails = (
  raw: RawRecord,
  kept: LibraryBundleComposite,
): number =>
  countListLoss(raw.markers, kept.markers) +
  countListLoss(raw.sheetMusic, kept.sheetMusic);

export const countDroppedMarks = (
  raw: RawRecord,
  kept: SheetMusicFileMarks,
): number => countListLoss(raw.marks, kept.marks);
