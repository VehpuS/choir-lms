import { clamp } from 'es-toolkit';

/**
 * The `Start point` (track-lead-in task 4.3, Decision 7): where a track starts
 * when its intro plays, in ms of the file. It is clamped to 0 up to the
 * track's length minus 1 s, and the file is never changed.
 */

/** How close to the end the start point may go. */
export const TRIM_END_GAP_MS = 1000;
/** The `−100 ms` … `+100 ms` buttons. */
export const TRIM_NUDGES_MS = [-100, -10, 10, 100] as const;
/** A dragged handle lands on this grid. */
export const TRIM_DRAG_STEP_MS = 10;
/** The waveform shows at least this much of the start, and this much past the point. */
const MIN_WINDOW_MS = 10_000;
const WINDOW_PAST_POINT_MS = 5000;

export const clampTrimMs = (ms: number, durationMs: number) => {
  return Math.round(clamp(ms, 0, Math.max(0, durationMs - TRIM_END_GAP_MS)));
};

/** How much of the track the start point's waveform shows, from 0. */
export const trimWindowMs = (durationMs: number, trimStartMs = 0) => {
  const wanted = Math.max(
    MIN_WINDOW_MS,
    Math.ceil((trimStartMs + WINDOW_PAST_POINT_MS) / 1000) * 1000,
  );

  return Math.max(0, Math.min(durationMs, wanted));
};

/** A dragged place across the window, as a start point on the 10 ms grid. */
export const trimFromRatio = (
  ratio: number,
  windowMs: number,
  durationMs: number,
) => {
  // The handle cannot be dragged past either edge of what is shown.
  const ms = Math.round((clamp(ratio, 0, 1) * windowMs) / TRIM_DRAG_STEP_MS);

  return clampTrimMs(ms * TRIM_DRAG_STEP_MS, durationMs);
};

export const formatTrimMs = (ms: number) => {
  return ms > 0
    ? `Starts at ${(ms / 1000).toFixed(3)} s`
    : 'Starts at the beginning';
};

export const formatNudge = (deltaMs: number) => {
  return `${deltaMs > 0 ? '+' : '−'}${Math.abs(deltaMs)} ms`;
};

/**
 * What `Preview` plays (track-lead-in 7.7): the last bar of a count, or the
 * last second of a silence, then the first few seconds of the music.
 */
export const describeIntroPreview = (
  mode: 'off' | 'silent' | 'count',
  musicMs: number,
) => {
  const music = `${Math.round(musicMs / 1000)} s of the music`;

  switch (mode) {
    case 'count':
      return `Preview plays the last bar of the count, then ${music}.`;
    case 'silent':
      return `Preview plays the last second of the silence, then ${music}.`;
    case 'off':
      return `Preview plays ${music} from the start point.`;
  }
};
