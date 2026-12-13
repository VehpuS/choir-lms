import { clamp, round } from 'es-toolkit';

import { PIANO_HIGHEST_MIDI, PIANO_LOWEST_MIDI } from './piano-pitch.ts';

/**
 * An item's intro (track-lead-in design Decision 1): what plays before a
 * saved track, an adjusted track or a saved loop when it starts from its
 * beginning. Every part is optional. Times are in the original audio's time;
 * speed and pitch are applied when the intro is planned, not stored here.
 */

export const MIN_SILENT_LEAD_IN_SECONDS = 0.5;
export const MAX_SILENT_LEAD_IN_SECONDS = 30;
export const MIN_COUNT_BARS = 1;
export const MAX_COUNT_BARS = 8;
export const MIN_COUNT_BEATS = 1;
export const MAX_COUNT_BEATS = 32;

export const MIN_INTRO_BPM = 20;
export const MAX_INTRO_BPM = 300;
export const MIN_BEATS_PER_BAR = 1;
export const MAX_BEATS_PER_BAR = 16;
export const DEFAULT_BEATS_PER_BAR = 4;
export const BEAT_UNITS = [1, 2, 4, 8, 16] as const;
export const DEFAULT_BEAT_UNIT = 4;

export const MIN_TONE_INTO_MUSIC_BEATS = 1;
export const MAX_TONE_INTO_MUSIC_BEATS = 16;
export const MIN_TONE_LEVEL_DB = -40;
export const MAX_TONE_LEVEL_DB = 0;
export const DEFAULT_TONE_LEVEL_DB = -12;

/** The trim stops at least this far before the track's end. */
export const TRIM_END_MARGIN_MS = 1000;

export const INTRO_TEMPO_SOURCES = [
  'manual',
  'tap',
  'midi',
  'musicxml',
  'analysis',
  'online',
] as const;
export type IntroTempoSource = (typeof INTRO_TEMPO_SOURCES)[number];

export const INTRO_ONLINE_SERVICES = ['getsongbpm', 'deezer'] as const;
export type IntroOnlineService = (typeof INTRO_ONLINE_SERVICES)[number];

export const INTRO_TONE_VOICES = ['organ', 'piano'] as const;
export type IntroToneVoice = (typeof INTRO_TONE_VOICES)[number];

export const INTRO_TONE_SOURCES = ['piano', 'score'] as const;
export type IntroToneSource = (typeof INTRO_TONE_SOURCES)[number];

export type IntroLeadIn =
  | { kind: 'silent'; seconds: number }
  | {
      kind: 'count';
      unit: 'bars' | 'beats';
      length: number;
      accentDownbeat: boolean;
      showVisualCount: boolean;
    };

export type IntroTempo = {
  bpm: number;
  beatsPerBar: number;
  beatUnit: number;
  /** The beat the music starts on (1-based); absent means beat 1. */
  pickupBeat?: number;
  source: IntroTempoSource;
  /** Which recording an `online` tempo came from, for the attribution. */
  onlineMatch?: {
    service: IntroOnlineService;
    id: string;
    title: string;
    artist: string;
  };
};

export type IntroToneSustain =
  | { kind: 'first-beat' }
  | { kind: 'until-music' }
  | { kind: 'into-music'; beats: number };

export type IntroTone = {
  /** The note as a MIDI number, on the piano's range. */
  midi: number;
  voice: IntroToneVoice;
  sustain: IntroToneSustain;
  /** The tone's level in dB below full scale. */
  levelDb: number;
  source: IntroToneSource;
};

export type ItemIntro = {
  leadIn?: IntroLeadIn;
  tempo?: IntroTempo;
  tone?: IntroTone;
  /** Tracks only: where the music starts, in ms of the original audio. */
  trimStartMs?: number;
};

/** What the intro belongs to; a loop has no trim (its own `startMs` is one). */
export type ItemIntroOwner =
  | { kind: 'track'; durationMs?: number }
  | { kind: 'loop' };

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const finiteNumber = (value: unknown): number | null => {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
};

const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

const oneOf = <T extends string | number>(
  options: readonly T[],
  value: unknown,
  fallback: T,
): T => {
  return options.find((option) => option === value) ?? fallback;
};

const clampedInteger = (
  value: unknown,
  min: number,
  max: number,
  fallback: number,
) => {
  const number = finiteNumber(value);

  return number === null ? fallback : clamp(Math.round(number), min, max);
};

const normalizeLeadIn = (value: unknown): IntroLeadIn | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }

  if (value.kind === 'silent') {
    const seconds = finiteNumber(value.seconds);

    if (seconds === null) {
      return undefined;
    }

    return {
      kind: 'silent',
      seconds: round(
        clamp(seconds, MIN_SILENT_LEAD_IN_SECONDS, MAX_SILENT_LEAD_IN_SECONDS),
        1,
      ),
    };
  }

  if (value.kind === 'count') {
    const unit = value.unit === 'beats' ? 'beats' : 'bars';
    const [min, max] =
      unit === 'bars'
        ? [MIN_COUNT_BARS, MAX_COUNT_BARS]
        : [MIN_COUNT_BEATS, MAX_COUNT_BEATS];

    return {
      kind: 'count',
      unit,
      length: clampedInteger(value.length, min, max, min),
      accentDownbeat: value.accentDownbeat !== false,
      showVisualCount: value.showVisualCount !== false,
    };
  }

  return undefined;
};

const normalizeOnlineMatch = (
  value: unknown,
): IntroTempo['onlineMatch'] | undefined => {
  if (
    !isRecord(value) ||
    !INTRO_ONLINE_SERVICES.some((service) => service === value.service) ||
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.title) ||
    typeof value.artist !== 'string'
  ) {
    return undefined;
  }

  return {
    service: value.service as IntroOnlineService,
    id: value.id,
    title: value.title,
    artist: value.artist,
  };
};

const normalizeTempo = (value: unknown): IntroTempo | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }

  const bpm = finiteNumber(value.bpm);

  // A tempo without a usable BPM says nothing, so it is dropped whole.
  if (bpm === null || bpm <= 0) {
    return undefined;
  }

  const beatsPerBar = clampedInteger(
    value.beatsPerBar,
    MIN_BEATS_PER_BAR,
    MAX_BEATS_PER_BAR,
    DEFAULT_BEATS_PER_BAR,
  );
  const pickup = finiteNumber(value.pickupBeat);
  const pickupBeat =
    pickup === null ? 1 : clamp(Math.round(pickup), 1, beatsPerBar);
  const source = oneOf(INTRO_TEMPO_SOURCES, value.source, 'manual');
  const onlineMatch =
    source === 'online' ? normalizeOnlineMatch(value.onlineMatch) : undefined;

  return {
    bpm: round(clamp(bpm, MIN_INTRO_BPM, MAX_INTRO_BPM), 1),
    beatsPerBar,
    beatUnit: oneOf(BEAT_UNITS, value.beatUnit, DEFAULT_BEAT_UNIT),
    ...(pickupBeat > 1 ? { pickupBeat } : {}),
    source,
    ...(onlineMatch ? { onlineMatch } : {}),
  };
};

const normalizeSustain = (value: unknown): IntroToneSustain => {
  if (!isRecord(value)) {
    return { kind: 'first-beat' };
  }

  if (value.kind === 'until-music') {
    return { kind: 'until-music' };
  }

  if (value.kind === 'into-music') {
    return {
      kind: 'into-music',
      beats: clampedInteger(
        value.beats,
        MIN_TONE_INTO_MUSIC_BEATS,
        MAX_TONE_INTO_MUSIC_BEATS,
        MIN_TONE_INTO_MUSIC_BEATS,
      ),
    };
  }

  return { kind: 'first-beat' };
};

const normalizeTone = (value: unknown): IntroTone | undefined => {
  if (!isRecord(value) || finiteNumber(value.midi) === null) {
    return undefined;
  }

  return {
    midi: clampedInteger(
      value.midi,
      PIANO_LOWEST_MIDI,
      PIANO_HIGHEST_MIDI,
      PIANO_LOWEST_MIDI,
    ),
    voice: oneOf(INTRO_TONE_VOICES, value.voice, 'organ'),
    sustain: normalizeSustain(value.sustain),
    levelDb: clampedInteger(
      value.levelDb,
      MIN_TONE_LEVEL_DB,
      MAX_TONE_LEVEL_DB,
      DEFAULT_TONE_LEVEL_DB,
    ),
    source: oneOf(INTRO_TONE_SOURCES, value.source, 'piano'),
  };
};

/**
 * The largest trim a track allows: one second before its end, or no limit
 * when its duration is not known yet.
 */
export const maxTrimStartMs = (durationMs: number | undefined) => {
  const duration = finiteNumber(durationMs);

  return duration === null
    ? Number.POSITIVE_INFINITY
    : Math.max(0, Math.round(duration) - TRIM_END_MARGIN_MS);
};

const normalizeTrim = (
  value: unknown,
  owner: ItemIntroOwner,
): number | undefined => {
  const trim = finiteNumber(value);

  if (owner.kind !== 'track' || trim === null) {
    return undefined;
  }

  const clamped = clamp(Math.round(trim), 0, maxTrimStartMs(owner.durationMs));

  return clamped > 0 ? clamped : undefined;
};

/**
 * Builds a valid intro from untrusted input, such as a stored library read, a
 * bundle or the `Intro` sheet. Each part is read on its own: a malformed part
 * is dropped, numbers are clamped to the spec's ranges and anything missing
 * takes its default. Returns `undefined` when nothing usable is left, so
 * callers remove the field instead of storing an empty intro.
 */
export const normalizeItemIntro = (
  value: unknown,
  owner: ItemIntroOwner,
): ItemIntro | undefined => {
  if (!isRecord(value)) {
    return undefined;
  }

  const leadIn = normalizeLeadIn(value.leadIn);
  const tempo = normalizeTempo(value.tempo);
  const tone = normalizeTone(value.tone);
  const trimStartMs = normalizeTrim(value.trimStartMs, owner);

  if (!leadIn && !tempo && !tone && trimStartMs === undefined) {
    return undefined;
  }

  return {
    ...(leadIn ? { leadIn } : {}),
    ...(tempo ? { tempo } : {}),
    ...(tone ? { tone } : {}),
    ...(trimStartMs !== undefined ? { trimStartMs } : {}),
  };
};

/**
 * The intro a saved track plays: its own, or for an adjusted track without
 * one, its parent track's. Pass the parent when the track is adjusted. A loop
 * never inherits its track's intro, so loops read `loop.intro` directly.
 */
export const resolveTrackIntro = (
  track: { intro?: ItemIntro; adjustment?: unknown },
  parentTrack?: { intro?: ItemIntro },
): ItemIntro | undefined => {
  if (track.intro) {
    return track.intro;
  }

  return track.adjustment !== undefined ? parentTrack?.intro : undefined;
};
