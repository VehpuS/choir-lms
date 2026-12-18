import {
  MIN_COMPOSITE_STEMS,
  type CompositeStem,
  type CompositeTrack,
  type SheetMusicSource,
} from '@org/audio-library-models';

import { formatDurationLabel } from '../../drive/utils/drive-library-metadata';

/**
 * The stem options sheet's content (composite-tracks design Decision 3 and the
 * `This is my part` requirement): the stem's name, whether it is the user's
 * part, its offset with the steppers that change it, its track's sheet music
 * (stem-sheet-music-shortcut) and removal. Pure; the sheet view and the store
 * calls sit around it.
 */

export const MAX_STEM_OFFSET_MS = 30_000;
export const OFFSET_STEP_DELTAS_MS = [-100, -10, 10, 100] as const;

const MINUS_SIGN = '−';
const RECORDING_SUBTITLE = 'Your recording';

export const STEM_OPTIONS_COPY = {
  nameLabel: 'Stem name',
  mineLabel: 'This is my part',
  mineHint: 'Used by the "Without my part" presets',
  offsetLabel: 'Offset',
  offsetHint:
    'Shifts this stem later, or earlier with a negative value. Use it when a stem was exported with a lead-in.',
  removeLabel: 'Remove this stem',
  showOriginalLabel: 'Show original track',
  viewSheetMusicLabel: 'View sheet music',
  doneLabel: 'Done',
  deleteQuestion:
    'A composite needs at least two stems. Removing this one deletes the composite. The tracks stay in your library.',
  deleteLabel: 'Delete composite',
  keepLabel: 'Keep composite',
} as const;

/** `Sheet music (3)`: the row for a stem whose track has several files. */
export const formatStemSheetMusicLabel = (count: number): string =>
  `Sheet music (${count})`;

/**
 * The stem's sheet music row (stem-sheet-music-shortcut design Decisions 1-2):
 * one file opens straight in the viewer, several open the track's own list.
 */
export type StemSheetMusicModel =
  | { kind: 'one'; label: string; sheetMusicId: string; fileLabel: string }
  | { kind: 'several'; label: string; count: number };

export type OffsetStep = {
  deltaMs: number;
  label: string;
  /** True when the step would not move the offset (it is at the limit). */
  disabled: boolean;
};

export type StemOptionsModel = {
  stemId: string;
  trackId: string;
  title: string;
  subtitle: string;
  name: string;
  mine: boolean;
  offsetMs: number;
  offsetLabel: string;
  steps: OffsetStep[];
  /** True when removing this stem would leave fewer than two. */
  removeAsksToDelete: boolean;
  /** Null when the track has no sheet music or is gone: no row. */
  sheetMusic: StemSheetMusicModel | null;
};

/** `+0 ms`, `+250 ms`, `−100 ms`: always signed, with a true minus sign. */
export const formatOffsetLabel = (offsetMs: number): string =>
  `${offsetMs < 0 ? MINUS_SIGN : '+'}${Math.abs(offsetMs)} ms`;

/**
 * The offset after one step, held to the limit either way. An offset already
 * past the limit (a recording stem sung late in a long track is lined up past
 * it) stays where it is unless the step moves it back toward zero.
 */
export const stepOffsetMs = (offsetMs: number, deltaMs: number): number => {
  const next = offsetMs + deltaMs;

  if (Math.abs(offsetMs) > MAX_STEM_OFFSET_MS) {
    return Math.abs(next) < Math.abs(offsetMs) ? next : offsetMs;
  }

  return Math.min(MAX_STEM_OFFSET_MS, Math.max(-MAX_STEM_OFFSET_MS, next));
};

const formatStepLabel = (deltaMs: number): string =>
  `${deltaMs < 0 ? MINUS_SIGN : '+'}${Math.abs(deltaMs)}`;

const resolveSheetMusicRow = (
  sheetMusic: readonly Pick<SheetMusicSource, 'id' | 'label'>[] | undefined,
): StemSheetMusicModel | null => {
  const [first] = sheetMusic ?? [];

  if (!sheetMusic || !first) {
    return null;
  }

  if (sheetMusic.length === 1) {
    return {
      kind: 'one',
      label: STEM_OPTIONS_COPY.viewSheetMusicLabel,
      sheetMusicId: first.id,
      fileLabel: first.label,
    };
  }

  return {
    kind: 'several',
    label: formatStemSheetMusicLabel(sheetMusic.length),
    count: sheetMusic.length,
  };
};

const findStem = (
  composite: CompositeTrack,
  stemId: string,
): CompositeStem | undefined =>
  composite.stems.find((stem) => stem.id === stemId);

export const resolveStemOptionsModel = (input: {
  composite: CompositeTrack;
  stemId: string;
  /** The stem's library track, when it is still there. */
  track?: { name: string; durationMs?: number };
  /** The sheet music of the track that owns the stem's track's list. */
  sheetMusic?: readonly Pick<SheetMusicSource, 'id' | 'label'>[];
}): StemOptionsModel | null => {
  const stem = findStem(input.composite, input.stemId);

  if (!stem) {
    return null;
  }

  // A recording stem plays the take, not the track it was sung over.
  const duration = formatDurationLabel(
    stem.recording ? stem.recording.durationMs : input.track?.durationMs,
  );
  const subtitleParts = [
    stem.recording ? RECORDING_SUBTITLE : input.track?.name,
    duration,
  ].filter((part): part is string => Boolean(part));

  return {
    stemId: stem.id,
    trackId: stem.trackId,
    title: stem.name,
    subtitle: subtitleParts.join(' · '),
    name: stem.name,
    mine: stem.mine,
    offsetMs: stem.offsetMs,
    offsetLabel: formatOffsetLabel(stem.offsetMs),
    steps: OFFSET_STEP_DELTAS_MS.map((deltaMs) => ({
      deltaMs,
      label: formatStepLabel(deltaMs),
      disabled: stepOffsetMs(stem.offsetMs, deltaMs) === stem.offsetMs,
    })),
    removeAsksToDelete: input.composite.stems.length <= MIN_COMPOSITE_STEMS,
    // A missing track has no list to show.
    sheetMusic: input.track ? resolveSheetMusicRow(input.sheetMusic) : null,
  };
};
