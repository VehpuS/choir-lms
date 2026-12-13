import type { AbortSignalLike } from '../offline-keeping';

/** How often a paused save looks again, in case an `online` event is missed. */
export const RECHECK_INTERVAL_MS = 30_000;
/** How often a save paused for its session looks for a new one. */
export const SESSION_CHECK_INTERVAL_MS = 1_000;

type ConnectionScope = {
  addEventListener?: (type: string, listener: () => void) => void;
  removeEventListener?: (type: string, listener: () => void) => void;
  navigator?: { onLine?: boolean };
};

// No DOM lib in this project, so the browser is read off `globalThis`; on
// native there is no `navigator.onLine` and a save never pauses for it.
const scope = () => globalThis as unknown as ConnectionScope;

const createAbortError = () =>
  Object.assign(new Error('The wait was cancelled.'), { name: 'AbortError' });

/** False only when the browser knows it has no connection. */
export const isBrowserOnline = (target: ConnectionScope = scope()) =>
  target.navigator?.onLine !== false;

/**
 * Waits until `isReady` is true, checking every `intervalMs` and whenever
 * `eventName` fires on the window; rejects when `signal` aborts.
 */
const waitUntil = (options: {
  eventName?: string;
  intervalMs: number;
  isReady: () => boolean;
  signal: AbortSignalLike;
  target: ConnectionScope;
}) => {
  const { eventName, intervalMs, isReady, signal, target } = options;

  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) {
      reject(createAbortError());

      return;
    }

    const cleanUp = () => {
      clearInterval(timer);
      signal.removeEventListener('abort', onAbort);

      if (eventName) {
        target.removeEventListener?.(eventName, check);
      }
    };
    const check = () => {
      if (isReady()) {
        cleanUp();
        resolve();
      }
    };
    const onAbort = () => {
      cleanUp();
      reject(createAbortError());
    };
    const timer = setInterval(check, intervalMs);

    signal.addEventListener('abort', onAbort, { once: true });

    if (eventName) {
      target.addEventListener?.(eventName, check);
    }
  });
};

/** Resolves when the browser says it is online again. */
export const waitForOnline = (
  signal: AbortSignalLike,
  target: ConnectionScope = scope(),
) =>
  waitUntil({
    eventName: 'online',
    intervalMs: RECHECK_INTERVAL_MS,
    isReady: () => isBrowserOnline(target),
    signal,
    target,
  });

/**
 * Resolves once a Drive session other than the one that ended is available
 * (after Reconnect), so the files that failed with it can be tried again.
 */
export const waitForNewSession = (
  getAccessToken: () => string | undefined,
  signal: AbortSignalLike,
  target: ConnectionScope = scope(),
) => {
  const ended = getAccessToken();

  return waitUntil({
    intervalMs: SESSION_CHECK_INTERVAL_MS,
    isReady: () => {
      const token = getAccessToken();

      return token !== undefined && token !== ended;
    },
    signal,
    target,
  });
};
