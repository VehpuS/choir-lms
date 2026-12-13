import { round } from 'es-toolkit';

import type { IntroTempoCandidate } from './intro-tempo-candidates.ts';

// The tempo and meter at the start of an attached MIDI or MusicXML file
// (track-lead-in Decision 5). Both formats give the tempo in quarter notes per
// minute; the candidate counts the beat a singer feels instead: a half note in
// 2/2, and a dotted note in 6/8, 9/8 or 12/8 (so 12/8 at 204 quarters a minute
// is four beats a bar at 136).

export type ScoreTempoStart = {
  /** Quarter notes per minute. */
  readonly quarterBpm: number;
  /** The written time signature, as `[beats, beatType]`. */
  readonly meter?: readonly [number, number];
};

const isCompound = ([beats, beatType]: readonly [number, number]) =>
  beats > 3 && beats % 3 === 0 && beatType >= 8;

const isMeter = (meter: readonly number[] | undefined) =>
  meter !== undefined &&
  meter.length === 2 &&
  meter.every((value) => Number.isInteger(value) && value > 0);

/**
 * The candidate for a file's opening tempo and meter, counted in felt beats.
 * Gives null when the tempo is not a positive number.
 */
export const scoreTempoCandidate = (
  { quarterBpm, meter }: ScoreTempoStart,
  source: 'midi' | 'musicxml',
): IntroTempoCandidate | null => {
  if (!Number.isFinite(quarterBpm) || quarterBpm <= 0) {
    return null;
  }
  if (!meter || !isMeter(meter)) {
    return { source, bpm: round(quarterBpm, 1) };
  }
  const [beats, beatType] = meter;
  const beatTypeBpm = (quarterBpm * beatType) / 4;
  return isCompound(meter)
    ? {
        source,
        bpm: round(beatTypeBpm / 3, 1),
        beatsPerBar: beats / 3,
        beatUnit: beatType,
      }
    : {
        source,
        bpm: round(beatTypeBpm, 1),
        beatsPerBar: beats,
        beatUnit: beatType,
      };
};

const COMMENT_PATTERN = /<!--[\s\S]*?-->/g;
const SOUND_TEMPO_PATTERN = /<sound\b[^>]*\btempo\s*=\s*["']([\d.]+)["']/;
const METRONOME_PATTERN = /<metronome\b[^>]*>([\s\S]*?)<\/metronome>/;
const BEAT_UNIT_PATTERN = /<beat-unit\b[^>]*>\s*([a-z]+)\s*<\/beat-unit>/;
const PER_MINUTE_PATTERN = /<per-minute\b[^>]*>\s*([\d.]+)\s*<\/per-minute>/;
const TIME_PATTERN = /<time\b[^>]*>([\s\S]*?)<\/time>/;
const BEATS_PATTERN = /<beats\b[^>]*>\s*(\d+)\s*<\/beats>/;
const BEAT_TYPE_PATTERN = /<beat-type\b[^>]*>\s*(\d+)\s*<\/beat-type>/;

/** Quarter notes per note value named by MusicXML's `<beat-unit>`. */
const QUARTERS_PER_UNIT: Record<string, number> = {
  whole: 4,
  half: 2,
  quarter: 1,
  eighth: 0.5,
  '16th': 0.25,
};

/** A metronome mark's tempo in quarter notes, used when there is no `<sound tempo>`. */
const readMetronome = (xml: string) => {
  const body = METRONOME_PATTERN.exec(xml)?.[1];
  const unit = body ? BEAT_UNIT_PATTERN.exec(body)?.[1] : undefined;
  const perMinute = body ? PER_MINUTE_PATTERN.exec(body)?.[1] : undefined;
  const quarters = unit ? QUARTERS_PER_UNIT[unit] : undefined;
  if (!body || quarters === undefined || perMinute === undefined) {
    return undefined;
  }
  const dotted = /<beat-unit-dot\b/.test(body) ? 1.5 : 1;
  return Number.parseFloat(perMinute) * quarters * dotted;
};

const readMeter = (xml: string): [number, number] | undefined => {
  const body = TIME_PATTERN.exec(xml)?.[1];
  const beats = body ? BEATS_PATTERN.exec(body)?.[1] : undefined;
  const beatType = body ? BEAT_TYPE_PATTERN.exec(body)?.[1] : undefined;
  return beats && beatType
    ? [Number.parseInt(beats, 10), Number.parseInt(beatType, 10)]
    : undefined;
};

/**
 * The first tempo and time signature of a MusicXML score: its first
 * `<sound tempo>`, or its first metronome mark, and its first `<time>`.
 */
export const extractMusicXmlTempo = (
  musicXml: string,
): IntroTempoCandidate | null => {
  const xml = musicXml.replace(COMMENT_PATTERN, '');
  const soundTempo = SOUND_TEMPO_PATTERN.exec(xml)?.[1];
  const quarterBpm =
    soundTempo === undefined
      ? readMetronome(xml)
      : Number.parseFloat(soundTempo);
  return quarterBpm === undefined
    ? null
    : scoreTempoCandidate({ quarterBpm, meter: readMeter(xml) }, 'musicxml');
};
