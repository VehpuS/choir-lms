import {
  PIANO_HIGHEST_MIDI,
  PIANO_LOWEST_MIDI,
  type IntroToneVoice,
  type ItemIntro,
} from '@org/audio-library-models';
import { clamp } from 'es-toolkit';

/**
 * The lead-in plan (track-lead-in design Decision 4): when each click, the
 * starting tone and the item itself begin, for an item played at a speed and
 * pitch. It is pure, so playback, the `Intro` sheet's preview and the punch
 * pre-roll share it and it is tested without audio.
 *
 * Times named `…Ms` without `track` are wall-clock milliseconds from the start
 * of the lead-in. Times in the track's own audio are named `track…Ms`.
 */

const MS_PER_MINUTE = 60_000;
const MS_PER_SECOND = 1_000;

/** A tone without a tempo to measure beats by holds for this long per beat. */
export const UNTIMED_TONE_BEAT_MS = 1_000;
/** A tone that stops at a boundary fades over this long, ending on it. */
export const TONE_RELEASE_MS = 80;
/** A tone that carries into the music fades over this long after its beats. */
export const TONE_FADE_OUT_MS = 400;

export type LeadInBeat = {
  atMs: number;
  /** The beat's number in its bar, from 1, as the visual count shows it. */
  beatInBar: number;
  /** The bar's number in the count, from 1. */
  bar: number;
  accent: boolean;
};

export type LeadInTone = {
  /** The note after the item's pitch shift, kept on the piano's range. */
  midi: number;
  voice: IntroToneVoice;
  levelDb: number;
  startMs: number;
  /** Full level until here, then a linear fade to silence at `endMs`. */
  fadeStartMs: number;
  endMs: number;
};

export type LeadInPlan = {
  /** Wall-clock time from the start of the lead-in to the music's entry. */
  totalMs: number;
  /** One beat's length at the item's speed; `null` without a tempo. */
  beatMs: number | null;
  beats: LeadInBeat[];
  showVisualCount: boolean;
  tone: LeadInTone | null;
  /**
   * When the track itself starts, from the start of the lead-in. It equals
   * `totalMs` unless part of the lead-in plays over the track (punch).
   */
  trackStartMs: number;
  /** Where in the track's audio playback starts. */
  trackOffsetMs: number;
  /**
   * How much of the track's audio plays under the lead-in before the music's
   * entry; zero except in punch.
   */
  trackLeadMs: number;
};

export type LeadInPlanInput = {
  intro: ItemIntro | undefined;
  speedMultiplier?: number;
  pitchSemitones?: number;
  /**
   * Punch only: the track audio there is before `In`. The lead-in then ends
   * on `In`; when it is longer than this, the rest is synthesized before the
   * track starts, and the track plays under the end of the lead-in.
   */
  availableMs?: number;
  /**
   * Punch only: where `In` is in the track's audio. Defaults to the intro's
   * trim.
   */
  entryTrackMs?: number;
};

const positiveOr = (value: number | undefined, fallback: number) =>
  value !== undefined && Number.isFinite(value) && value > 0 ? value : fallback;

const countBeats = (intro: ItemIntro, beatMs: number): LeadInBeat[] => {
  const { leadIn, tempo } = intro;

  if (leadIn?.kind !== 'count' || !tempo) {
    return [];
  }

  const { beatsPerBar } = tempo;
  const entryBeat = tempo.pickupBeat ?? 1;
  // Beats of the bar the music enters in that the count still plays.
  const pickupBeats = entryBeat - 1;
  const fullBars = leadIn.length * beatsPerBar;
  const total =
    leadIn.unit === 'beats'
      ? leadIn.length
      : pickupBeats > 0
        ? fullBars - beatsPerBar + pickupBeats
        : fullBars;
  // Numbered back from the entry, so the beat before it is `entryBeat - 1`.
  const firstPosition =
    (((pickupBeats - total) % beatsPerBar) + beatsPerBar) % beatsPerBar;

  return Array.from({ length: total }, (_, index) => {
    const position = firstPosition + index;
    const beatInBar = (position % beatsPerBar) + 1;

    return {
      atMs: index * beatMs,
      beatInBar,
      bar: Math.floor(position / beatsPerBar) + 1,
      accent: leadIn.accentDownbeat && beatInBar === 1,
    };
  });
};

const planTone = (
  intro: ItemIntro,
  pitchSemitones: number,
  toneBeatMs: number,
  totalMs: number,
): LeadInTone | null => {
  const { tone } = intro;

  if (!tone) {
    return null;
  }

  const shared = {
    midi: clamp(
      Math.round(tone.midi + pitchSemitones),
      PIANO_LOWEST_MIDI,
      PIANO_HIGHEST_MIDI,
    ),
    voice: tone.voice,
    levelDb: tone.levelDb,
    startMs: 0,
  };

  if (tone.sustain.kind === 'into-music') {
    const fadeStartMs = totalMs + tone.sustain.beats * toneBeatMs;

    return { ...shared, fadeStartMs, endMs: fadeStartMs + TONE_FADE_OUT_MS };
  }

  const endMs =
    tone.sustain.kind === 'until-music'
      ? totalMs
      : Math.min(toneBeatMs, totalMs);

  return {
    ...shared,
    fadeStartMs: Math.max(0, endMs - TONE_RELEASE_MS),
    endMs,
  };
};

/**
 * Plans an intro's lead-in at the item's speed and pitch. A count runs at
 * `bpm × speed`; a pickup on beat k stops the count's last bar before beat k.
 * Silence keeps its length in seconds. A count without a tempo plays nothing.
 * A starting tone with no lead-in gets one beat of its own (or a second without
 * a tempo), so its note is heard before the music.
 */
export const planLeadIn = (input: LeadInPlanInput): LeadInPlan => {
  const intro = input.intro ?? {};
  const speed = positiveOr(input.speedMultiplier, 1);
  const pitchSemitones = input.pitchSemitones ?? 0;
  const beatMs = intro.tempo ? MS_PER_MINUTE / (intro.tempo.bpm * speed) : null;
  const beats = beatMs === null ? [] : countBeats(intro, beatMs);
  const toneBeatMs = beatMs ?? UNTIMED_TONE_BEAT_MS;

  let totalMs = 0;

  if (intro.leadIn?.kind === 'silent') {
    totalMs = intro.leadIn.seconds * MS_PER_SECOND;
  } else if (beatMs !== null && beats.length > 0) {
    totalMs = beats.length * beatMs;
  }

  if (totalMs === 0 && intro.tone) {
    totalMs = toneBeatMs;
  }

  const entryTrackMs = input.entryTrackMs ?? intro.trimStartMs ?? 0;
  const availableMs =
    input.availableMs === undefined ? 0 : Math.max(0, input.availableMs);
  // Track audio runs `speed` times faster than the wall clock.
  const trackLeadMs = Math.min(availableMs, totalMs * speed);
  const trackStartMs = totalMs - trackLeadMs / speed;

  return {
    totalMs,
    beatMs,
    beats,
    showVisualCount:
      intro.leadIn?.kind === 'count' &&
      beats.length > 0 &&
      intro.leadIn.showVisualCount,
    tone: planTone(intro, pitchSemitones, toneBeatMs, totalMs),
    trackStartMs,
    trackOffsetMs: Math.max(0, entryTrackMs - trackLeadMs),
    trackLeadMs,
  };
};
