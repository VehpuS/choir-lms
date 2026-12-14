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
 * One pause for the whole save, and a hold the person puts on it. The pause: the first file that finds the connection
 * gone (or the Drive session ended) pauses it, every other file waits for the
 * same moment, and all go on together. Without a way to wait, `pause` returns
 * null and the caller fails or stops as it would have. The hold lasts until
 * the person releases it or the save stops, whatever the connection does.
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
  let hold: { promise: Promise<void>; release: () => void } | null = null;

  const endHold = () => {
    hold?.release();
    hold = null;
  };

  signal.addEventListener('abort', endHold);

  return {
    getReason: (): SavePauseReason | undefined => (hold ? 'user' : reason),
    isHeld: () => hold !== null,
    /** Holds the save; false when it was held already. */
    holdByUser(): boolean {
      if (hold || signal.aborted) {
        return false;
      }

      let release = () => undefined as void;
      const promise = new Promise<void>((resolve) => {
        release = resolve;
      });

      hold = { promise, release };
      onChange();

      return true;
    },
    /** Lets a held save go on; false when it was not held. */
    releaseByUser(): boolean {
      if (!hold) {
        return false;
      }

      endHold();
      onResume();

      return true;
    },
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
    /** Resolves at once, or when the pause and the hold have both ended. */
    async whenResumed(): Promise<void> {
      while ((hold || gate) && !signal.aborted) {
        await (hold?.promise ?? gate);
      }
    },
  };
};
