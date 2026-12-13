import {
  DEFAULT_BEAT_UNIT,
  DEFAULT_BEATS_PER_BAR,
  MAX_BEATS_PER_BAR,
  MAX_INTRO_BPM,
  MIN_BEATS_PER_BAR,
  MIN_INTRO_BPM,
  scaleIntroBpm,
  type IntroTempo,
  type IntroTempoCandidate,
} from '@org/audio-library-models';
import { clamp, round } from 'es-toolkit';

/**
 * The tempo part of the `Intro` sheet's draft (track-lead-in task 4.2, design
 * §10). A compound meter is counted in dotted beats, as the file tempo is
 * (Decision 5): 6/8 is two beats a bar with an eighth-note `beatUnit`, so a
 * `beatUnit` of 8 always reads as a compound meter (`beatsPerBar × 3` / 8).
 */

export type IntroMeter = Pick<IntroTempo, 'beatUnit' | 'beatsPerBar'>;

export const METER_PRESETS = [
  { label: '4/4', meter: { beatUnit: 4, beatsPerBar: 4 } },
  { label: '3/4', meter: { beatUnit: 4, beatsPerBar: 3 } },
  { label: '6/8', meter: { beatUnit: 8, beatsPerBar: 2 } },
] as const satisfies ReadonlyArray<{ label: string; meter: IntroMeter }>;

export type IntroTempoAction =
  | { type: 'tempo-bpm-typed'; bpm: number }
  | { type: 'tempo-bpm-stepped'; direction: 1 | -1 }
  | { type: 'tempo-bpm-scaled'; factor: 2 | 0.5 }
  | { type: 'tempo-meter-changed'; meter: IntroMeter }
  | { type: 'tempo-beats-per-bar-stepped'; direction: 1 | -1 }
  | { type: 'tempo-pickup-stepped'; direction: 1 | -1 }
  | { type: 'tempo-candidate-used'; candidate: IntroTempoCandidate }
  | { type: 'tempo-cleared' };

/** The written meter: `6/8` for two dotted beats, `5/4` for five quarters. */
export const meterLabel = ({ beatUnit, beatsPerBar }: IntroMeter) => {
  return beatUnit === 8 ? `${beatsPerBar * 3}/8` : `${beatsPerBar}/${beatUnit}`;
};

/** The preset chip a meter shows as, or `other`. */
export const meterPresetOf = (meter: IntroMeter | undefined) => {
  const preset = METER_PRESETS.find(
    (entry) =>
      entry.meter.beatUnit === (meter?.beatUnit ?? DEFAULT_BEAT_UNIT) &&
      entry.meter.beatsPerBar === (meter?.beatsPerBar ?? DEFAULT_BEATS_PER_BAR),
  );

  return preset?.label ?? 'other';
};

/** A typed BPM, or null when the text is not a tempo the intro can use. */
export const parseTypedBpm = (text: string): number | null => {
  const value = Number(text.trim().replace(',', '.'));

  return text.trim() !== '' && Number.isFinite(value) && value > 0
    ? round(clamp(value, MIN_INTRO_BPM, MAX_INTRO_BPM), 1)
    : null;
};

const withBpm = (tempo: IntroTempo | undefined, bpm: number): IntroTempo => {
  return {
    beatUnit: tempo?.beatUnit ?? DEFAULT_BEAT_UNIT,
    beatsPerBar: tempo?.beatsPerBar ?? DEFAULT_BEATS_PER_BAR,
    ...(tempo?.pickupBeat ? { pickupBeat: tempo.pickupBeat } : {}),
    bpm: round(clamp(bpm, MIN_INTRO_BPM, MAX_INTRO_BPM), 1),
    // A tempo the user changed by hand is their own entry, not a source's.
    source: 'manual',
  };
};

// The pickup stays inside the bar when the bar gets shorter.
const withMeter = (tempo: IntroTempo, meter: IntroMeter): IntroTempo => {
  const { pickupBeat, ...rest } = tempo;
  const kept =
    pickupBeat !== undefined && pickupBeat <= meter.beatsPerBar
      ? { pickupBeat }
      : {};

  return { ...rest, ...meter, ...kept };
};

const fromCandidate = (
  tempo: IntroTempo | undefined,
  candidate: IntroTempoCandidate,
): IntroTempo => {
  const meter = {
    beatUnit: candidate.beatUnit ?? tempo?.beatUnit ?? DEFAULT_BEAT_UNIT,
    beatsPerBar:
      candidate.beatsPerBar ?? tempo?.beatsPerBar ?? DEFAULT_BEATS_PER_BAR,
  };
  const used: IntroTempo = {
    ...meter,
    bpm: round(clamp(candidate.bpm, MIN_INTRO_BPM, MAX_INTRO_BPM), 1),
    source: candidate.source,
    ...(candidate.onlineMatch ? { onlineMatch: candidate.onlineMatch } : {}),
  };

  return tempo?.pickupBeat
    ? withMeter({ ...used, pickupBeat: tempo.pickupBeat }, meter)
    : used;
};

const reduceMeter = (
  tempo: IntroTempo,
  action: Extract<
    IntroTempoAction,
    {
      type:
        | 'tempo-meter-changed'
        | 'tempo-beats-per-bar-stepped'
        | 'tempo-pickup-stepped';
    }
  >,
): IntroTempo => {
  switch (action.type) {
    case 'tempo-meter-changed':
      return withMeter(tempo, action.meter);
    case 'tempo-beats-per-bar-stepped':
      return withMeter(tempo, {
        beatUnit: tempo.beatUnit,
        beatsPerBar: clamp(
          tempo.beatsPerBar + action.direction,
          MIN_BEATS_PER_BAR,
          MAX_BEATS_PER_BAR,
        ),
      });
    case 'tempo-pickup-stepped': {
      const { pickupBeat, ...rest } = tempo;
      const next = clamp(
        (pickupBeat ?? 1) + action.direction,
        1,
        tempo.beatsPerBar,
      );

      return next > 1 ? { ...rest, pickupBeat: next } : rest;
    }
  }
};

/** The draft's tempo after an action; undefined means no tempo is set. */
export const reduceIntroTempo = (
  tempo: IntroTempo | undefined,
  action: IntroTempoAction,
): IntroTempo | undefined => {
  switch (action.type) {
    case 'tempo-bpm-typed':
      return withBpm(tempo, action.bpm);
    case 'tempo-bpm-stepped':
      return tempo
        ? withBpm(tempo, Math.round(tempo.bpm) + action.direction)
        : tempo;
    case 'tempo-bpm-scaled':
      return tempo
        ? withBpm(tempo, scaleIntroBpm(tempo.bpm, action.factor))
        : tempo;
    case 'tempo-candidate-used':
      return fromCandidate(tempo, action.candidate);
    case 'tempo-cleared':
      return undefined;
    default:
      return tempo ? reduceMeter(tempo, action) : tempo;
  }
};
