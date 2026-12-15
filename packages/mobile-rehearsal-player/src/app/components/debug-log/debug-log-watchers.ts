import type { DebugLog, DebugLogValue } from './debug-log-core';

/**
 * What is logged without any area asking (in-app-debug-log design Decision 5):
 * page errors, the page's life (hidden, shown, frozen), device changes and a
 * once-a-second sample of the registered state. Installed while recording and
 * removed when it stops. The browser is behind `DebugLogScope` so this is
 * specced with a fake one.
 */

export type WatchedTarget = 'window' | 'document' | 'devices' | 'audioSession';
export type ScopeListener = (event: Record<string, unknown>) => void;

export type DebugLogScope = {
  on: (
    target: WatchedTarget,
    type: string,
    listener: ScopeListener,
  ) => () => void;
  visibilityState: () => string;
  audioSessionState: () => string | null;
  audioSessionType: () => string | null;
  /** Milliseconds on a monotonic clock, to see when a timer fires late. */
  now: () => number;
  listDevices: () => Promise<Array<{ kind: string; label: string }>>;
  /** Calls `callback` every `ms` until stopped: an interval, not a one-shot timer. */
  repeat: (callback: () => void, ms: number) => unknown;
  stopRepeating: (handle: unknown) => void;
};

export const SAMPLE_INTERVAL_MS = 1000;
/** A timer firing this much later than it should means the page was busy or suspended. */
export const LAG_LIMIT_MS = 250;
/** The audio clock is written every this many ticks. */
export const CLOCK_EVERY_TICKS = 3;
/** The device list is read every this many ticks, to catch a change that raised no event. */
export const DEVICE_POLL_TICKS = 5;
/** A sample is written when it changed, and at least this often. */
export const SAMPLE_HEARTBEAT_TICKS = 10;

/** A file's name without the path or query, so no address of the person's is kept. */
const baseName = (source: unknown): string | null =>
  typeof source === 'string' && source !== ''
    ? (source.split('?')[0].split('/').pop() ?? null)
    : null;

const reasonText = (reason: unknown): string =>
  reason instanceof Error
    ? `${reason.name}: ${reason.message}`
    : typeof reason === 'string'
      ? reason
      : 'not an error';

export const installDebugLogWatchers = (options: {
  log: DebugLog;
  scope: DebugLogScope;
  readSamples: () => Record<string, DebugLogValue>;
  /** The audio clock against the wall clock, or null when nothing is running. */
  readClock?: () => Record<string, DebugLogValue> | null;
}): (() => void) => {
  const { log, scope } = options;
  const removers: Array<() => void> = [];
  const watch = (
    target: WatchedTarget,
    type: string,
    listener: ScopeListener,
  ) => {
    removers.push(scope.on(target, type, listener));
  };
  let knownDevices = '';
  const logDevices = (event: string) => {
    void scope
      .listDevices()
      .then((devices) => {
        knownDevices = JSON.stringify(devices);
        log.record('devices', event, { devices });
      })
      .catch((error: unknown) =>
        log.record('devices', 'list-failed', { error: reasonText(error) }),
      );
  };

  watch('window', 'error', (event) =>
    log.record('page', 'error', {
      message: event.message,
      source: baseName(event.filename),
      line: event.lineno,
      column: event.colno,
    }),
  );
  watch('window', 'unhandledrejection', (event) =>
    log.record('page', 'unhandled-rejection', {
      reason: reasonText(event.reason),
    }),
  );
  watch('document', 'visibilitychange', () =>
    log.record('page', 'visibility', { state: scope.visibilityState() }),
  );
  watch('window', 'pagehide', (event) =>
    log.record('page', 'pagehide', { persisted: event.persisted === true }),
  );
  watch('window', 'pageshow', (event) =>
    log.record('page', 'pageshow', { persisted: event.persisted === true }),
  );
  watch('document', 'freeze', () => log.record('page', 'freeze'));
  watch('document', 'resume', () => log.record('page', 'resume'));
  watch('devices', 'devicechange', () => logDevices('changed'));
  watch('audioSession', 'statechange', () =>
    log.record('audio-session', 'state', {
      state: scope.audioSessionState(),
      type: scope.audioSessionType(),
    }),
  );

  log.record('page', 'visibility', { state: scope.visibilityState() });
  logDevices('listed');

  let previous = '';
  let ticksSinceWrite = 0;
  let ticks = 0;
  let lastTickAt = scope.now();
  const sample = () => {
    const samples = options.readSamples();
    const text = JSON.stringify(samples);

    ticksSinceWrite += 1;

    if (text !== previous || ticksSinceWrite >= SAMPLE_HEARTBEAT_TICKS) {
      previous = text;
      ticksSinceWrite = 0;
      log.record('sample', 'state', samples);
    }
  };
  const tick = () => {
    const at = scope.now();
    const lagMs = Math.round(at - lastTickAt - SAMPLE_INTERVAL_MS);

    lastTickAt = at;
    ticks += 1;

    if (lagMs > LAG_LIMIT_MS) {
      log.record('page', 'event-loop-lag', { lagMs });
    }

    sample();

    if (ticks % DEVICE_POLL_TICKS === 0) {
      void scope
        .listDevices()
        .then((devices) => {
          // Only a difference from what was last logged is news.
          if (JSON.stringify(devices) !== knownDevices) {
            knownDevices = JSON.stringify(devices);
            log.record('devices', 'changed-without-event', { devices });
          }
        })
        .catch(() => undefined);
    }

    if (ticks % CLOCK_EVERY_TICKS === 0) {
      const clock = options.readClock?.() ?? null;

      if (clock) {
        log.record('clock', 'tick', clock);
      }
    }
  };

  sample();

  // One interval for the whole recording. (A timer that schedules the next one
  // from inside its own callback, on a scope whose timer repeats, doubles
  // every second: that froze the app until the system closed it.)
  const timer = scope.repeat(tick, SAMPLE_INTERVAL_MS);

  return () => {
    removers.splice(0).forEach((remove) => remove());
    scope.stopRepeating(timer);
  };
};
