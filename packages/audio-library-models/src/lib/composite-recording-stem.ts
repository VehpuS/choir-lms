import { setStemMine } from './composite-mine.ts';
import {
  getStemTrackId,
  type CompositeStem,
  type CompositeTrack,
} from './composite-track.ts';
import type { Recording } from './recording.ts';

/**
 * A recording added to a composite as a stem (composite-recording-stems
 * design). The recording is lined up once, when it is added: its first playing
 * stretch says where it sits on the track it was sung over, and the composite's
 * stem for that track says where that track sits on the composite. The result
 * is stored as an ordinary stem offset.
 */

/** What is read of a recording to add it as a stem. */
export type RecordingStemSource = Pick<
  Recording,
  'id' | 'name' | 'durationMs' | 'nudgeMs' | 'shaping' | 'timeline'
> & { lineage: { track: Pick<Recording['lineage']['track'], 'id'> } };

export type RecordingStemRefusal =
  | 'track-not-in-composite'
  | 'shaped'
  | 'already-added'
  | 'not-aligned';

export type RecordingStemPlan =
  | {
      fits: true;
      /** The composite's stem for the track the recording was sung over. */
      anchorStemId: string;
      offsetMs: number;
      name: string;
    }
  | { fits: false; reason: RecordingStemRefusal };

export const RECORDING_STEM_REFUSAL_COPY: Record<RecordingStemRefusal, string> =
  {
    'track-not-in-composite': 'Its track is not in this composite',
    shaped: 'Recorded at a different speed or key',
    'already-added': 'Already a stem of this composite',
    'not-aligned': 'Not recorded along with the track',
  };

/** Speeds this close to 1 count as normal speed. */
const NORMAL_RATE_TOLERANCE = 0.001;
const MAX_STEM_NAME_LENGTH = 40;

const isNormalShaping = (shaping: RecordingStemSource['shaping']): boolean =>
  Math.abs(shaping.rate - 1) <= NORMAL_RATE_TOLERANCE &&
  shaping.pitchSemitones === 0;

/**
 * Where the recording's first sample sits on its track, in track time: the
 * first stretch the track was playing, taken back to the recording's start,
 * plus the nudge (a positive nudge plays the recording later). Undefined when
 * the track never played while recording, so there is nothing to line up with.
 */
export const getRecordingTrackStartMs = (
  recording: Pick<RecordingStemSource, 'nudgeMs' | 'timeline'>,
): number | undefined => {
  const first = recording.timeline.find(
    (segment) =>
      !segment.held && segment.recordingEndMs > segment.recordingStartMs,
  );

  return first === undefined
    ? undefined
    : Math.round(
        first.trackStartMs - first.recordingStartMs + recording.nudgeMs,
      );
};

/** `Alto (Recording 2)`: the part, then the take. */
export const nameRecordingStem = (
  anchorStemName: string,
  recordingName: string,
): string =>
  `${anchorStemName} (${recordingName})`
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_STEM_NAME_LENGTH);

/** Whether this recording can become a stem of the composite, and how. */
export const planRecordingStem = (
  composite: Pick<CompositeTrack, 'stems'>,
  recording: RecordingStemSource,
): RecordingStemPlan => {
  if (composite.stems.some((stem) => stem.recording?.id === recording.id)) {
    return { fits: false, reason: 'already-added' };
  }

  const anchor = composite.stems.find(
    (stem) => getStemTrackId(stem) === recording.lineage.track.id,
  );

  if (!anchor) {
    return { fits: false, reason: 'track-not-in-composite' };
  }

  if (!isNormalShaping(recording.shaping)) {
    return { fits: false, reason: 'shaped' };
  }

  const trackStartMs = getRecordingTrackStartMs(recording);

  if (trackStartMs === undefined || recording.durationMs <= 0) {
    return { fits: false, reason: 'not-aligned' };
  }

  return {
    fits: true,
    anchorStemId: anchor.id,
    offsetMs: anchor.offsetMs + trackStartMs,
    name: nameRecordingStem(anchor.name, recording.name),
  };
};

const nextStemId = (stems: readonly Pick<CompositeStem, 'id'>[]): string => {
  const used = new Set(stems.map((stem) => stem.id));
  let index = stems.length + 1;

  while (used.has(`stem-${index}`)) {
    index += 1;
  }

  return `stem-${index}`;
};

/**
 * The composite with the recording added as its last stem, marked as the
 * user's part (the mark moves from any other stem). Null when the recording
 * does not fit; the plan says why.
 */
export const addCompositeRecordingStem = (
  composite: CompositeTrack,
  recording: RecordingStemSource,
): CompositeTrack | null => {
  const plan = planRecordingStem(composite, recording);

  if (!plan.fits) {
    return null;
  }

  const stem: CompositeStem = {
    id: nextStemId(composite.stems),
    trackId: recording.lineage.track.id,
    recording: { id: recording.id, durationMs: recording.durationMs },
    name: plan.name,
    offsetMs: plan.offsetMs,
    mine: false,
  };

  return {
    ...composite,
    stems: setStemMine([...composite.stems, stem], stem.id, true),
  };
};

/** The composites a recording can be added to, in the order given. */
export const listCompositesForRecording = <
  Composite extends Pick<CompositeTrack, 'stems'>,
>(
  composites: readonly Composite[],
  recording: RecordingStemSource,
): Composite[] =>
  composites.filter((composite) =>
    composite.stems.some(
      (stem) => getStemTrackId(stem) === recording.lineage.track.id,
    ),
  );
