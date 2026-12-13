/**
 * The lead-in's hand-over to the track (track-lead-in 3.1, design "Decided
 * after spike 1.1"): starting the media element so the start point reaches the
 * output on the beat the lead-in ends on, `entryAt` on the playback context's
 * clock. The element operations are injected, since the track player owns the
 * element, so this is tested with fakes.
 *
 * - Chromium (strategy B): the element is routed into the shared graph, its
 *   output gate is closed, and shortly before the beat it is seeked so that,
 *   after its start-up delay, the start point plays exactly on the beat. The
 *   gate opens on the beat, so the early start is never heard. Timer lateness
 *   drops out because the seek is computed when the timer fires.
 * - WebKit (strategy A): the element stays out of the graph unless pitch
 *   routed it. During the count its source is reloaded so the start is a
 *   fresh one (the only kind WebKit started on time in the spike), it is
 *   seeked to the start point, and `play()` is called at the beat minus its
 *   start-up delay. It is never muted with `element.muted` (finding 10).
 */

export type LeadInJoinEngine = 'chromium' | 'webkit';

/**
 * Start-up delay from `play()` to the start point at the output, until a
 * measured one replaces it. Chromium's is the spike's (25 ms); WebKit's is a
 * first guess to confirm on a real iPhone (6.2).
 */
export const DEFAULT_START_DELAY_SECONDS: Record<LeadInJoinEngine, number> = {
  chromium: 0.025,
  webkit: 0.05,
};

/** How long before the beat the gated early start fires (spike: 300 ms). */
export const EARLY_START_SECONDS = 0.3;
/**
 * With the closed loop the element starts this early instead (spike strategy
 * C), so there is time to measure and correct it behind the gate.
 */
export const LOOP_EARLY_START_SECONDS = 1.5;

export type LeadInJoinElement = {
  /** Moves the element to `seconds` in the track's audio. */
  seek: (seconds: number) => void;
  play: () => Promise<unknown>;
  /** Reloads the element's source and resolves once it can play again. */
  reload: () => Promise<unknown>;
};

/** The gate's gain, as an `AudioParam`. */
export type LeadInGateLike = {
  setValueAtTime: (value: number, time: number) => unknown;
  cancelScheduledValues: (time: number) => unknown;
};

export type LeadInJoinTimers = {
  setTimeout: (run: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
};

export type LeadInJoinOptions = {
  engine: LeadInJoinEngine;
  clock: { readonly currentTime: number };
  element: LeadInJoinElement;
  /** Chromium only: the element route's output gain. */
  gate: LeadInGateLike | null;
  /** When the start point should reach the output, in context seconds. */
  entryAt: number;
  /** The start point, in seconds of the track's audio. */
  trackOffsetSeconds: number;
  /** The item's speed, as the element's `playbackRate`. */
  rate: number;
  startDelaySeconds?: number;
  /** How long before the beat the Chromium early start fires. */
  earlyStartSeconds?: number;
  timers?: LeadInJoinTimers;
};

/** Where and when the element was started, for the closed loop. */
export type LeadInJoinStart = {
  /** Where the element was seeked to, in seconds of the track's audio. */
  seekSeconds: number;
  /** When the start point should reach the output, by the delay model. */
  arrivalTime: number;
};

export type LeadInJoin = {
  /**
   * Stops a join that has not started the element and reopens the gate, so
   * `Skip` (or leaving the item) never leaves the element silent.
   */
  cancel: () => void;
  /** Resolves once `play()` was called, or with null if cancelled first. */
  started: Promise<LeadInJoinStart | null>;
};

/**
 * A hidden page throttles timers and, on a locked iPhone, interrupts the
 * context; either way the lead-in is skipped and the item starts as it would
 * without one, so a locked playlist advance plays on.
 */
export const shouldSkipLeadIn = (state: {
  pageHidden: boolean;
  contextState: string;
}) => state.pageHidden || state.contextState !== 'running';

const MS_PER_SECOND = 1_000;

const defaultTimers: LeadInJoinTimers = {
  setTimeout: (run, ms) => setTimeout(run, ms),
  clearTimeout: (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
};

export const scheduleLeadInJoin = (options: LeadInJoinOptions): LeadInJoin => {
  const {
    clock,
    element,
    engine,
    entryAt,
    gate,
    rate,
    timers = defaultTimers,
    trackOffsetSeconds,
    earlyStartSeconds = EARLY_START_SECONDS,
  } = options;
  const delay =
    options.startDelaySeconds ?? DEFAULT_START_DELAY_SECONDS[engine];
  const isGated = engine === 'chromium' && gate !== null;
  let handle: unknown = null;
  let cancelled = false;
  let settle: (start: LeadInJoinStart | null) => void = () => undefined;
  const started = new Promise<LeadInJoinStart | null>((resolve) => {
    settle = resolve;
  });

  const after = (seconds: number, run: () => void) => {
    handle = timers.setTimeout(
      () => {
        handle = null;

        if (!cancelled) {
          run();
        }
      },
      Math.max(0, seconds * MS_PER_SECOND),
    );
  };

  const play = (seekSeconds: number) => {
    void element.play();
    settle({
      seekSeconds,
      arrivalTime:
        clock.currentTime + delay + (trackOffsetSeconds - seekSeconds) / rate,
    });
  };

  if (isGated) {
    const now = clock.currentTime;

    gate.cancelScheduledValues(now);
    gate.setValueAtTime(0, now);
    gate.setValueAtTime(1, entryAt);

    after(entryAt - earlyStartSeconds - now, () => {
      // How long the element plays before the beat, after its start-up.
      const lead = entryAt - clock.currentTime - delay;
      const position = trackOffsetSeconds - lead * rate;

      if (position >= 0) {
        element.seek(position);
        play(position);

        return;
      }

      // Too near the track's start to start early: start from the top, later.
      element.seek(0);
      after(lead - trackOffsetSeconds / rate, () => {
        play(0);
      });
    });
  } else {
    void element.reload().then(() => {
      if (cancelled) {
        return;
      }

      element.seek(trackOffsetSeconds);
      after(entryAt - delay - clock.currentTime, () => {
        play(trackOffsetSeconds);
      });
    });
  }

  return {
    started,
    cancel: () => {
      if (cancelled) {
        return;
      }

      cancelled = true;

      if (handle !== null) {
        timers.clearTimeout(handle);
        handle = null;
      }

      if (isGated) {
        const now = clock.currentTime;

        gate.cancelScheduledValues(now);
        gate.setValueAtTime(1, now);
      }

      settle(null);
    },
  };
};
