import { clamp, median, round } from 'es-toolkit';

import { MAX_INTRO_BPM, MIN_INTRO_BPM } from './item-intro.ts';

// The tap pad in the `Intro` sheet (track-lead-in Decision 5). Taps are kept
// as they come; the reading uses the median gap of the last taps, ignores the
// gap after the first tap of a run (it is usually late), and starts a new run
// after a pause.

/** The longest gap between taps that still counts (20 BPM). */
export const TAP_MAX_GAP_MS = 60_000 / MIN_INTRO_BPM;
/** A gap this many times the current beat starts a new run. */
export const TAP_PAUSE_FACTOR = 2;
/** Taps used for the reading. */
export const TAP_WINDOW = 12;
/** Taps needed before a tempo is shown. */
export const TAP_MIN_FOR_TEMPO = 4;

export type IntroTap = {
  /** When the tap happened, on any steady clock. */
  readonly atMs: number;
  /** Where the track was when the tap happened, if it was playing. */
  readonly trackMs?: number;
  /** The track's playback speed at the tap. Defaults to 1. */
  readonly speedMultiplier?: number;
};

export type IntroTapRun = {
  readonly taps: readonly IntroTap[];
  /** How many taps this run has had, including ones out of the window. */
  readonly tapCount: number;
};

export type IntroTapReading = {
  readonly tapCount: number;
  /** The track's own tempo (taps made at another speed are scaled back). */
  readonly bpm: number | null;
  /**
   * Where the beat falls in the track, as an offset from 0 within one beat,
   * from taps made while the track played. Null until enough such taps.
   */
  readonly beatPhaseMs: number | null;
};

export const EMPTY_TAP_RUN: IntroTapRun = { taps: [], tapCount: 0 };

const trackGapsMs = (taps: readonly IntroTap[]) =>
  taps
    .slice(1)
    .map(
      (tap, index) =>
        (tap.atMs - (taps[index]?.atMs ?? tap.atMs)) *
        (tap.speedMultiplier ?? 1),
    );

/** The gaps the reading uses, in the track's time. */
const usableGapsMs = (run: IntroTapRun) => {
  const gaps = trackGapsMs(run.taps);
  // The window still starts at the run's first tap: drop that late first gap.
  return run.tapCount === run.taps.length ? gaps.slice(1) : gaps;
};

const beatMsOf = (run: IntroTapRun) => {
  if (run.tapCount < TAP_MIN_FOR_TEMPO) {
    return null;
  }
  const gaps = usableGapsMs(run);
  return gaps.length > 0 ? median(gaps) : null;
};

/** Adds a tap, starting a new run after a pause. Out-of-order taps are ignored. */
export const addIntroTap = (run: IntroTapRun, tap: IntroTap): IntroTapRun => {
  const last = run.taps.at(-1);
  if (!last) {
    return { taps: [tap], tapCount: 1 };
  }
  const gapMs = tap.atMs - last.atMs;
  if (!(gapMs > 0)) {
    return run;
  }
  const gaps = trackGapsMs(run.taps);
  const usualGapMs =
    gaps.length > 1 ? median(gaps) / (last.speedMultiplier ?? 1) : null;
  const paused =
    gapMs > TAP_MAX_GAP_MS ||
    (usualGapMs !== null && gapMs > usualGapMs * TAP_PAUSE_FACTOR);
  if (paused) {
    return { taps: [tap], tapCount: 1 };
  }
  return {
    taps: [...run.taps, tap].slice(-TAP_WINDOW),
    tapCount: run.tapCount + 1,
  };
};

/**
 * The beat's offset in the track, as the circular mean of each tap's track
 * position within one beat.
 */
const beatPhaseOf = (taps: readonly IntroTap[], beatMs: number) => {
  const positions = taps.flatMap(({ trackMs }) =>
    trackMs === undefined ? [] : [trackMs],
  );
  if (positions.length < TAP_MIN_FOR_TEMPO) {
    return null;
  }
  let x = 0;
  let y = 0;
  for (const trackMs of positions) {
    const angle = ((trackMs % beatMs) / beatMs) * 2 * Math.PI;
    x += Math.cos(angle);
    y += Math.sin(angle);
  }
  const angle = Math.atan2(y, x);
  const phase = Math.round(
    ((angle / (2 * Math.PI)) * beatMs + beatMs) % beatMs,
  );
  // A phase just under a whole beat rounds up to it, which is beat 0.
  return phase >= Math.round(beatMs) ? 0 : phase;
};

export const readIntroTaps = (run: IntroTapRun): IntroTapReading => {
  const beatMs = beatMsOf(run);
  if (beatMs === null || !(beatMs > 0)) {
    return { tapCount: run.tapCount, bpm: null, beatPhaseMs: null };
  }
  const bpm = round(clamp(60_000 / beatMs, MIN_INTRO_BPM, MAX_INTRO_BPM), 1);
  return {
    tapCount: run.tapCount,
    bpm,
    beatPhaseMs: beatPhaseOf(run.taps, 60_000 / bpm),
  };
};
