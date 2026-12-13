import type {
  IntroLeadIn,
  IntroTempo,
  ItemIntro,
} from '@org/audio-library-models';

import { planLeadIn, type LeadInPlan } from './lead-in-plan.ts';

/**
 * The punch pre-roll's lead-in (track-lead-in 5.1 and 5.2, design Decision 4
 * and §9): a count and a starting note that end on `In`, over the pre-roll's
 * own track audio. When `In` is closer to the start than the pre-roll, the
 * missing time is synthesized before the track starts, and a count fills it
 * when there is a tempo to count in.
 *
 * Track times (`…TrackMs`, `inMs`, `preRollMs`) are in ms of the track's audio;
 * the plan's own times are wall-clock ms from the start of the lead-in.
 */

const MS_PER_MINUTE = 60_000;

/** The count a punch uses when the track's intro has none. */
export const DEFAULT_PUNCH_COUNT: Extract<IntroLeadIn, { kind: 'count' }> = {
  kind: 'count',
  unit: 'bars',
  length: 1,
  accentDownbeat: true,
  showVisualCount: true,
};

export type PunchLeadInInput = {
  /** The track's saved intro, for its tempo, count and starting note. */
  intro: ItemIntro | undefined;
  countIn: boolean;
  startingNote: boolean;
  /** A tempo set in the punch sheet, for a track whose intro has none. */
  tempo?: IntroTempo;
  inMs: number;
  preRollMs: number;
  speedMultiplier?: number;
  pitchSemitones?: number;
};

export type PunchLeadIn = {
  plan: LeadInPlan;
  /** True when a count was added only because `In` is close to the start. */
  addedCount: boolean;
};

const positiveOr = (value: number | undefined, fallback: number) =>
  value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback;

/** Whole bars, at least the count's own, long enough to cover `missingTrackMs`. */
const countCovering = (
  count: Extract<IntroLeadIn, { kind: 'count' }>,
  tempo: IntroTempo,
  missingTrackMs: number,
) => {
  const barTrackMs = (tempo.beatsPerBar * MS_PER_MINUTE) / tempo.bpm;
  const bars = Math.ceil(missingTrackMs / barTrackMs);
  const ownBeats =
    count.unit === 'bars' ? count.length * tempo.beatsPerBar : count.length;

  return bars * tempo.beatsPerBar > ownBeats
    ? { ...count, unit: 'bars' as const, length: bars }
    : count;
};

/** The punch's tempo: the intro's, else the sheet's; the pickup is the track start's, not `In`'s. */
const punchTempo = (input: PunchLeadInInput): IntroTempo | undefined => {
  const tempo = input.intro?.tempo ?? input.tempo;

  if (!tempo) {
    return undefined;
  }

  const { pickupBeat: _pickup, ...rest } = tempo;

  return rest;
};

/**
 * Plans the punch pre-roll's lead-in, or `null` when the pre-roll plays as
 * the track alone (no count and no starting note).
 */
export const planPunchLeadIn = (
  input: PunchLeadInInput,
): PunchLeadIn | null => {
  const speed = positiveOr(input.speedMultiplier, 1);
  const inMs = Math.max(0, input.inMs);
  const preRollMs = Math.max(0, input.preRollMs);
  const tempo = punchTempo(input);
  const missingTrackMs = Math.max(0, preRollMs - inMs);
  const addedCount = !input.countIn && missingTrackMs > 0 && Boolean(tempo);
  const tone = input.startingNote ? input.intro?.tone : undefined;
  const savedCount =
    input.intro?.leadIn?.kind === 'count'
      ? input.intro.leadIn
      : DEFAULT_PUNCH_COUNT;
  const leadIn =
    tempo && (input.countIn || addedCount)
      ? countCovering(savedCount, tempo, missingTrackMs)
      : undefined;

  if (!leadIn && !tone) {
    return null;
  }

  const count = planLeadIn({
    intro: {
      ...(leadIn ? { leadIn } : {}),
      ...(tempo ? { tempo } : {}),
      ...(tone ? { tone } : {}),
    },
    speedMultiplier: speed,
    pitchSemitones: input.pitchSemitones,
  });
  // The pre-roll keeps its length; the count runs over its end.
  const totalMs = Math.max(count.totalMs, preRollMs / speed);
  const shiftMs = totalMs - count.totalMs;
  const trackLeadMs = Math.min(inMs, totalMs * speed);

  return {
    addedCount,
    plan: {
      ...count,
      totalMs,
      beats: count.beats.map((beat) => ({
        ...beat,
        atMs: beat.atMs + shiftMs,
      })),
      tone: count.tone
        ? {
            ...count.tone,
            startMs: count.tone.startMs + shiftMs,
            fadeStartMs: count.tone.fadeStartMs + shiftMs,
            endMs: count.tone.endMs + shiftMs,
          }
        : null,
      trackLeadMs,
      trackStartMs: totalMs - trackLeadMs / speed,
      trackOffsetMs: inMs - trackLeadMs,
    },
  };
};
