import {
  MAX_SPEED_MULTIPLIER,
  resolvePlayableItemIntro,
  type ItemIntro,
  type PlayableItem,
} from '@org/audio-library-models';
import {
  planPunchLeadIn,
  type PunchLeadIn,
  type PunchRange,
} from '@org/audio-mixing';

import { getIntroLookup } from '../../intro/lead-in/intro-lookup-store';
import { LOOP_EARLY_START_SECONDS } from '../../intro/lead-in/lead-in-join';

/**
 * The armed punch's count-in and starting note (track-lead-in 5.1): planned
 * from the range's switches and the track's intro, at the item's speed and
 * pitch when it plays.
 */

export type PunchShaping = { speedMultiplier: number; pitchSemitones: number };

/** The intro a punch takes its tempo, count and note from. */
export const punchIntroFor = (item: PlayableItem | null) =>
  item ? resolvePlayableItemIntro(item, getIntroLookup()) : undefined;

export const punchLeadInFor = (
  range: PunchRange,
  intro: ItemIntro | undefined,
  shaping: PunchShaping = { speedMultiplier: 1, pitchSemitones: 0 },
): PunchLeadIn | null =>
  planPunchLeadIn({
    intro,
    countIn: Boolean(range.countIn),
    startingNote: Boolean(range.startingNote),
    tempo: range.tempo,
    inMs: range.inMs,
    preRollMs: range.preRollMs,
    ...shaping,
  });

/**
 * How far before its start point a lead-in may start the track: in Chromium
 * the track starts up to 1.5 s early, silenced, at up to double speed.
 */
export const PUNCH_LEAD_IN_EARLY_MS =
  LOOP_EARLY_START_SECONDS * 1_000 * MAX_SPEED_MULTIPLIER;

/**
 * The range with where its lead-in may start the track, so the punch neither
 * moves an early start back nor misses its countdown. The lead-in's start
 * point is the same at any speed, since the count's length in track time
 * does not change.
 */
export const withLeadInStart = (
  range: PunchRange,
  intro: ItemIntro | undefined,
): PunchRange => {
  const leadIn = punchLeadInFor(range, intro);

  return leadIn
    ? {
        ...range,
        playFromMs: Math.max(
          0,
          leadIn.plan.trackOffsetMs - PUNCH_LEAD_IN_EARLY_MS,
        ),
      }
    : range;
};
