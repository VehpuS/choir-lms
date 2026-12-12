import { clamp, round } from 'es-toolkit';

import {
  type IntroTempo,
  type IntroTempoSource,
  MAX_INTRO_BPM,
  MIN_INTRO_BPM,
} from './item-intro.ts';

// The tempo candidates the `Intro` sheet shows (track-lead-in Decision 5).
// Each source gives a candidate; two sources that are independent of each
// other and agree within 2%, allowing double or half, make the tempo
// confident. Nothing here saves a tempo: the user confirms it.

/** How far apart two tempos can be and still agree. */
export const TEMPO_AGREEMENT_TOLERANCE = 0.02;
/** An analysis below this confidence gives no candidate. */
export const MIN_ANALYSIS_CONFIDENCE = 0.5;

export type IntroTempoCandidate = {
  readonly bpm: number;
  readonly source: IntroTempoSource;
  readonly beatsPerBar?: number;
  readonly beatUnit?: number;
  /** Where the first beat falls in the track, when the source knows. */
  readonly phaseMs?: number;
  /** How sure local analysis is, from 0 to 1. */
  readonly confidence?: number;
  readonly onlineMatch?: IntroTempo['onlineMatch'];
};

export type RankedIntroTempoCandidate = IntroTempoCandidate & {
  /** Another, independent source agrees with this one. */
  readonly confident: boolean;
  /** The sources that agree with this one, double and half included. */
  readonly agreesWith: readonly IntroTempoSource[];
};

export type IntroTempoCandidates = {
  /** The candidates in the order the sheet lists them. */
  readonly candidates: readonly RankedIntroTempoCandidate[];
  /** The candidate to pre-fill: the first one. */
  readonly suggested: RankedIntroTempoCandidate | null;
  /**
   * Two independent sources disagree, so the file may be stretched,
   * re-pitched or a different arrangement.
   */
  readonly sourcesDisagree: boolean;
};

/**
 * Sources that can confirm each other. A MIDI and a MusicXML file usually
 * come from the same score, and a typed tempo is only the user's entry.
 */
const SOURCE_FAMILY: Record<IntroTempoSource, string | null> = {
  manual: null,
  tap: 'tap',
  midi: 'score',
  musicxml: 'score',
  analysis: 'analysis',
  online: 'online',
};

/**
 * Which reading of the tempo to list first. Analysis is last because it is the
 * source most likely to be double or half the felt beat.
 */
const SOURCE_PRIORITY: readonly IntroTempoSource[] = [
  'midi',
  'musicxml',
  'tap',
  'online',
  'analysis',
  'manual',
];

const priorityOf = ({ source }: IntroTempoCandidate) =>
  SOURCE_PRIORITY.indexOf(source);

/** Whether two tempos agree within 2%, allowing double or half. */
export const introTemposAgree = (a: number, b: number) =>
  [1, 2, 0.5].some(
    (factor) =>
      Math.abs(a - b * factor) / (b * factor) <= TEMPO_AGREEMENT_TOLERANCE,
  );

/** The `×2` and `÷2` chips, kept in range. */
export const scaleIntroBpm = (bpm: number, factor: number) =>
  round(clamp(bpm * factor, MIN_INTRO_BPM, MAX_INTRO_BPM), 1);

const usable = (candidate: IntroTempoCandidate) =>
  Number.isFinite(candidate.bpm) &&
  candidate.bpm >= MIN_INTRO_BPM &&
  candidate.bpm <= MAX_INTRO_BPM &&
  (candidate.source !== 'analysis' ||
    (candidate.confidence ?? 0) >= MIN_ANALYSIS_CONFIDENCE);

const independent = (a: IntroTempoCandidate, b: IntroTempoCandidate) => {
  const familyA = SOURCE_FAMILY[a.source];
  const familyB = SOURCE_FAMILY[b.source];
  return familyA !== null && familyB !== null && familyA !== familyB;
};

export const rankIntroTempoCandidates = (
  found: readonly IntroTempoCandidate[],
): IntroTempoCandidates => {
  const kept = found.filter(usable);
  let sourcesDisagree = false;
  const ranked = kept.map((candidate): RankedIntroTempoCandidate => {
    const others = kept.filter((other) => independent(candidate, other));
    const agreeing = others.filter((other) =>
      introTemposAgree(candidate.bpm, other.bpm),
    );
    if (agreeing.length < others.length) {
      sourcesDisagree = true;
    }
    return {
      ...candidate,
      confident: agreeing.length > 0,
      agreesWith: [...new Set(agreeing.map(({ source }) => source))],
    };
  });
  const candidates = ranked
    .map((candidate, index) => ({ candidate, index }))
    .sort(
      (a, b) =>
        Number(b.candidate.confident) - Number(a.candidate.confident) ||
        priorityOf(a.candidate) - priorityOf(b.candidate) ||
        a.index - b.index,
    )
    .map(({ candidate }) => candidate);
  return { candidates, suggested: candidates[0] ?? null, sourcesDisagree };
};
