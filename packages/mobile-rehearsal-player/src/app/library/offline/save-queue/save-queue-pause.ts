import type { SavePauseReason } from './save-queue-types';

export type SavePauseDependencies = {
  /** False when the browser knows it is offline (`navigator.onLine`). */
  isOnline?: () => boolean;
  /** Resolves when the connection may be back; rejects when `signal` aborts. */
  waitForOnline?: (signal: AbortSignal) => Promise<void>;
  /** Resolves when a new Drive session is available; rejects on abort. */
  waitForSession?: (signal: AbortSignal) => Promise<void>;
};

/**
 * One pause for the whole save: the first file that finds the connection
 * gone (or the Drive session ended) pauses it, every other file waits for the
 * same moment, and all go on together. Without a way to wait, `pause` returns
 * null and the caller fails or stops as it would have.
 */
export const createSavePause = (options: {
  dependencies: SavePauseDependencies;
  onChange: () => void;
  onResume: () => void;
  signal: AbortSignal;
}) => {
  const { dependencies, onChange, onResume, signal } = options;
  let gate: Promise<void> | null = null;
  let reason: SavePauseReason | undefined;

  return {
    getReason: () => reason,
    isOffline: () => dependencies.isOnline?.() === false,
    pause(next: SavePauseReason): Promise<void> | null {
      if (gate) {
        return gate;
      }

      const wait =
        next === 'offline'
          ? dependencies.waitForOnline
          : dependencies.waitForSession;

      if (!wait) {
        return null;
      }

      reason = next;
      gate = wait(signal)
        .catch(() => undefined)
        .then(() => {
          gate = null;
          reason = undefined;

          if (!signal.aborted) {
            onResume();
          }
        });
      onChange();

      return gate;
    },
    /** Resolves at once, or when a pause ends. */
    whenResumed: () => gate ?? Promise.resolve(),
  };
};
