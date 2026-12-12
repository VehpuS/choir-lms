import type { IntroTempoCandidate } from '@org/audio-library-models';
import { round } from 'es-toolkit';

// The audio check (track-lead-in task 4.4, Decision 5): the beat tracker reads
// the first 30 s after the start point in a worker, and the result becomes the
// sheet's `Audio check` tempo and its `Align to first beat`.

/** How much of the track the check listens to. */
export const INTRO_ANALYSIS_SECONDS = 30;

/** What the worker posts back for a reading. */
export type IntroAnalysisReading = {
  bpm: number;
  bpmExact: number;
  candidates: readonly { bpm: number; relation: string }[];
  confidence: number | null;
  /** The beat nearest the first sound, from the start of what was sent. */
  firstBeatSec: number;
};

export type IntroAudioAnalysis = {
  bpm: number;
  /** From 0 to 1; `null` when the tracker could not measure it. */
  confidence: number | null;
  /** The first beat, in milliseconds from the start of the track. */
  firstBeatMs: number;
  /** Where the check started listening, in milliseconds from the track's start. */
  startMs: number;
};

export type IntroAnalysisOutcome =
  | { kind: 'found'; analysis: IntroAudioAnalysis }
  | { kind: 'none' }
  | { kind: 'failed' }
  | { kind: 'cancelled' };

/** The listened span as one channel: the channels' average, from `startMs`. */
export const monoWindow = (
  channels: readonly Float32Array[],
  sampleRate: number,
  startMs: number,
  seconds = INTRO_ANALYSIS_SECONDS,
) => {
  const length = channels[0]?.length ?? 0;
  const first = Math.min(length, Math.round((startMs / 1000) * sampleRate));
  const last = Math.min(length, first + Math.round(seconds * sampleRate));
  const mono = new Float32Array(last - first);

  for (const channel of channels) {
    for (let index = first; index < last; index += 1) {
      mono[index - first] += channel[index] / channels.length;
    }
  }

  return mono;
};

/** The worker's reading, placed on the track's own timeline. */
export const introAnalysisOutcome = (
  reading: IntroAnalysisReading | null,
  startMs: number,
): IntroAnalysisOutcome =>
  reading
    ? {
        analysis: {
          bpm: round(reading.bpmExact, 1),
          confidence: reading.confidence,
          firstBeatMs: startMs + Math.round(reading.firstBeatSec * 1000),
          startMs,
        },
        kind: 'found',
      }
    : { kind: 'none' };

/**
 * The `Audio check` candidate. Ranking drops it under the confidence floor
 * (Decision 5), so a weak reading gives no suggestion.
 */
export const analysisTempoCandidate = (
  analysis: IntroAudioAnalysis,
): IntroTempoCandidate => ({
  bpm: analysis.bpm,
  confidence: analysis.confidence ?? 0,
  phaseMs: analysis.firstBeatMs,
  source: 'analysis',
});
