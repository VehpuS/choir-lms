import {
  LEAD_IN_MIN_MATCH_SCORE,
  type LeadInCapture,
  type LeadInMatch,
} from '@org/audio-mixing';

import { LOOP_EARLY_START_SECONDS, type LeadInJoinStart } from './lead-in-join';

/**
 * The Chromium closed loop (spike 1.1 strategy C): the element was started
 * early behind the closed gate; this captures what it plays, matches it
 * against the file to learn when the start point will reach the output, and
 * corrects an error over 10 ms with a short rate nudge while the gate is
 * still closed. Re-seeking does not converge (each seek restarts the
 * time-stretcher); a nudge does in one or two rounds. The capture, matching
 * and waiting are injected, so this is tested without audio.
 */

/** A lead-in this long or longer leaves time for the loop. */
export const LEAD_IN_LOOP_MIN_SECONDS = LOOP_EARLY_START_SECONDS;
/**
 * A predicted error this small is left alone: a nudge at 1× engages the
 * time-stretcher and itself moved the start by about 20 ms in the spike.
 */
export const LOOP_TOLERANCE_SECONDS = 0.01;
/** Below this much time before the beat, no further correction is tried. */
export const LOOP_MIN_TIME_LEFT_SECONDS = 0.25;
export const LOOP_MAX_ROUNDS = 4;
/** The longest a nudge lasts, and how far it may move the rate. */
export const LOOP_MAX_NUDGE_SECONDS = 0.5;
export const LOOP_MAX_NUDGE_RATIO = 0.25;

export type LeadInClosedLoopOptions = {
  clock: { readonly currentTime: number };
  /** The context's sample rate, which the captures' frames count in. */
  sampleRate: number;
  /** When the start point should reach the output, in context seconds. */
  entryAt: number;
  start: LeadInJoinStart;
  /** The start point, in seconds of the track's audio. */
  trackOffsetSeconds: number;
  /** The item's speed. */
  rate: number;
  setRate: (rate: number) => void;
  /** The next stretch of the element's audio, or null if none came. */
  capture: () => Promise<LeadInCapture | null>;
  /** Matches a capture expected to start at `expectedSeconds` in the file. */
  locate: (capture: LeadInCapture, expectedSeconds: number) => LeadInMatch;
  wait: (seconds: number) => Promise<unknown>;
  /** Whether to stop early (`Skip`, or the item changed). */
  isCancelled?: () => boolean;
};

export type LeadInClosedLoopResult = {
  /** The predicted error after each round, in seconds; positive is late. */
  predictedErrors: number[];
  /** When the start point is now expected to reach the output. */
  arrivalTime: number;
};

export const runLeadInClosedLoop = async (
  options: LeadInClosedLoopOptions,
): Promise<LeadInClosedLoopResult> => {
  const { clock, entryAt, rate, start, trackOffsetSeconds } = options;
  const isCancelled = options.isCancelled ?? (() => false);
  const predictedErrors: number[] = [];
  let arrivalTime = start.arrivalTime;
  let isFirst = true;

  for (let round = 0; round < LOOP_MAX_ROUNDS; round += 1) {
    const captured = await options.capture();

    if (!captured || isCancelled()) {
      break;
    }

    // Where the capture should begin in the file: the seek on the first
    // round, then wherever the model now puts the element.
    const captureTime = captured.frame / options.sampleRate;
    const expectedSeconds = isFirst
      ? start.seekSeconds
      : trackOffsetSeconds - (arrivalTime - captureTime) * rate;

    isFirst = false;

    const match = options.locate(captured, expectedSeconds);

    // A capture that matches nothing (silence, a different file) is no
    // ground for a correction.
    if (match.score < LEAD_IN_MIN_MATCH_SCORE) {
      break;
    }

    arrivalTime = match.startPointTime;

    const error = arrivalTime - entryAt;
    const timeLeft = entryAt - clock.currentTime;

    predictedErrors.push(error);

    if (
      Math.abs(error) < LOOP_TOLERANCE_SECONDS ||
      timeLeft < LOOP_MIN_TIME_LEFT_SECONDS
    ) {
      break;
    }

    // Late means the content is behind: play faster for a moment.
    const nudge = Math.min(
      timeLeft - LOOP_MIN_TIME_LEFT_SECONDS,
      LOOP_MAX_NUDGE_SECONDS,
    );
    const ratio = Math.max(
      -LOOP_MAX_NUDGE_RATIO,
      Math.min(LOOP_MAX_NUDGE_RATIO, error / nudge),
    );
    const nudgedAt = clock.currentTime;

    options.setRate(rate * (1 + ratio));
    await options.wait(nudge);
    options.setRate(rate);

    // File seconds gained while nudged, as the context clock saw it.
    arrivalTime -= ratio * (clock.currentTime - nudgedAt);

    if (isCancelled()) {
      break;
    }
  }

  return { arrivalTime, predictedErrors };
};
