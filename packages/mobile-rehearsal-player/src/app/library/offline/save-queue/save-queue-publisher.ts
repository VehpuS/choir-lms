import type { SaveQueueSnapshot } from './save-queue-types';
import { IDLE_SAVE_QUEUE_SNAPSHOT } from './save-queue-types';

/** Progress-only updates reach the view at most this often. */
export const PUBLISH_INTERVAL_MS = 250;

type Listener = () => void;

/**
 * Hands snapshots of a save to its listeners: at once for a file starting or
 * ending, and at most a few times a second for bytes arriving, since chunks
 * arrive many times a second across three files.
 */
export const createSaveQueuePublisher = (options: {
  build: (previous: SaveQueueSnapshot) => SaveQueueSnapshot;
  setTimer: (callback: () => void, delayMs: number) => unknown;
  clearTimer: (handle: unknown) => void;
}) => {
  const listeners = new Set<Listener>();
  let snapshot: SaveQueueSnapshot = IDLE_SAVE_QUEUE_SNAPSHOT;
  let timer: unknown = null;

  const publishNow = () => {
    if (timer !== null) {
      options.clearTimer(timer);
      timer = null;
    }

    snapshot = options.build(snapshot);
    listeners.forEach((listener) => {
      listener();
    });
  };

  return {
    getSnapshot: () => snapshot,
    publishNow,
    publishSoon: () => {
      timer ??= options.setTimer(() => {
        timer = null;
        publishNow();
      }, PUBLISH_INTERVAL_MS);
    },
    subscribe: (listener: Listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};
