/**
 * Restart on the playback view (track-lead-in 7.1) sits between the timeline
 * times, close to Pause, so it acts only after a short hold. A quick tap
 * shows a hint instead. A screen reader or a keyboard click, which arrives
 * with no press before it, restarts at once.
 */
export const HOLD_TO_RESTART_MS = 500;
export const HOLD_HINT_MS = 1600;
export const RESTART_LABEL = 'Restart';
export const RESTART_HINT_LABEL = 'Hold to restart';
export const RESTART_ACCESSIBILITY_LABEL = 'Restart from the beginning';
export const RESTART_ACCESSIBILITY_HINT = 'Hold for half a second';

type TimerId = ReturnType<typeof setTimeout>;

export type HoldTimers = {
  clear: (id: TimerId) => void;
  start: (run: () => void, ms: number) => TimerId;
};

const defaultTimers: HoldTimers = {
  clear: (id) => clearTimeout(id),
  start: (run, ms) => setTimeout(run, ms),
};

export type HoldToRestart = {
  /** A finger or pointer went down. */
  press: () => void;
  /** It came up; before the hold is done this is a short tap. */
  release: () => void;
  /** The press ended some other way, like a scroll taking it over. */
  cancel: () => void;
  /** The control's click: restarts only when no press came before it. */
  click: () => void;
  dispose: () => void;
};

export const createHoldToRestart = (options: {
  holdMs?: number;
  onRestart: () => void;
  onShortTap: () => void;
  timers?: HoldTimers;
}): HoldToRestart => {
  const timers = options.timers ?? defaultTimers;
  const holdMs = options.holdMs ?? HOLD_TO_RESTART_MS;
  let pending: TimerId | null = null;
  let pressed = false;

  const stop = () => {
    if (pending !== null) {
      timers.clear(pending);
      pending = null;
    }
  };

  return {
    cancel: () => {
      stop();
      pressed = false;
    },
    click: () => {
      if (pressed) {
        pressed = false;
        return;
      }

      options.onRestart();
    },
    dispose: stop,
    press: () => {
      stop();
      pressed = true;
      pending = timers.start(() => {
        pending = null;
        options.onRestart();
      }, holdMs);
    },
    release: () => {
      if (pending === null) {
        return;
      }

      stop();
      options.onShortTap();
    },
  };
};
