import { classifySaveError } from './save-errors';
import { createSaveProgressMeter } from './save-progress-meter';
import { createSaveQueueTally } from './save-queue-tally';
import type {
  KeepOne,
  SaveQueueFile,
  SaveQueueSnapshot,
  SaveStopReason,
} from './save-queue-types';
import { IDLE_SAVE_QUEUE_SNAPSHOT } from './save-queue-types';

/** Files fetched at once; enough to be quick without flooding the connection. */
export const SAVE_QUEUE_CONCURRENCY = 3;
/** Waits before each retry of a file that failed for a passing reason. */
export const SAVE_RETRY_DELAYS_MS: readonly number[] = [2_000, 8_000, 30_000];
/** Progress-only updates reach the view at most this often. */
const PUBLISH_INTERVAL_MS = 250;

type Listener = () => void;

export type SaveQueueDependencies<File extends SaveQueueFile> = {
  concurrency?: number;
  keepOne: KeepOne<File>;
  now: () => number;
  retryDelaysMs?: readonly number[];
  /** Resolves after `delayMs`, or rejects at once when `signal` aborts. */
  wait: (delayMs: number, signal: AbortSignal) => Promise<void>;
  setTimer: (callback: () => void, delayMs: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

type QueuedFile<File> = { attempt: number; file: File };

/**
 * Keeps a list of files offline a few at a time and reports how far it has
 * got. One failing file never stops the rest; a file that failed for a passing
 * reason (the connection, a busy server) is tried again later. An ended Drive
 * session or a full device stops the whole save, since every later file would
 * fail the same way. `stop` cancels what is left; kept files stay kept.
 */
export const createSaveQueue = <File extends SaveQueueFile>(
  dependencies: SaveQueueDependencies<File>,
) => {
  const {
    concurrency = SAVE_QUEUE_CONCURRENCY,
    keepOne,
    now,
    retryDelaysMs = SAVE_RETRY_DELAYS_MS,
    wait,
  } = dependencies;
  const listeners = new Set<Listener>();
  const stopController = new AbortController();
  let snapshot: SaveQueueSnapshot = IDLE_SAVE_QUEUE_SNAPSHOT;
  let publishTimer: unknown = null;
  let tally: ReturnType<typeof createSaveQueueTally<File>> | null = null;
  let meter: ReturnType<typeof createSaveProgressMeter> | null = null;
  let stopReason: SaveStopReason | undefined;
  let status: SaveQueueSnapshot['status'] = 'idle';

  const buildSnapshot = (): SaveQueueSnapshot => {
    if (!tally || !meter) {
      return snapshot;
    }

    const counts = tally.read();
    const reading = meter.read({
      canEstimate: status === 'running' && counts.canEstimate,
      doneBytes: counts.bytes.done,
      nowMs: now(),
      remainingBytes: Math.max(0, counts.bytes.total - counts.bytes.done),
    });

    return {
      ...counts.snapshot,
      bytesPerSecond: status === 'running' ? reading.bytesPerSecond : undefined,
      secondsLeft: status === 'running' ? reading.secondsLeft : undefined,
      status,
      stopReason,
    };
  };

  const publishNow = () => {
    if (publishTimer !== null) {
      dependencies.clearTimer(publishTimer);
      publishTimer = null;
    }

    snapshot = buildSnapshot();
    listeners.forEach((listener) => {
      listener();
    });
  };

  // Chunks arrive many times a second across three files; the view only
  // needs a few updates a second.
  const publishSoon = () => {
    publishTimer ??= dependencies.setTimer(() => {
      publishTimer = null;
      publishNow();
    }, PUBLISH_INTERVAL_MS);
  };

  const stopWith = (reason: SaveStopReason) => {
    stopReason ??= reason;
    stopController.abort();
  };

  const keepWithRetries = async (
    queued: QueuedFile<File>,
    pending: QueuedFile<File>[],
  ) => {
    const { file } = queued;
    const fileTally = tally;

    if (!fileTally) {
      return;
    }

    fileTally.startFile(file);
    publishNow();

    try {
      const result = await keepOne(file, {
        onProgress: (receivedBytes, totalBytes) => {
          fileTally.progressFile(file, receivedBytes, totalBytes);
          publishSoon();
        },
        signal: stopController.signal,
      });

      if (result === 'not-stored') {
        fileTally.failFile(file, 'storage-full');
        stopWith('storage-full');
      } else {
        fileTally.keepFile(file, result === 'kept-partial');
      }
    } catch (error) {
      const outcome = classifySaveError(error);

      if (outcome.kind === 'abort' || stopController.signal.aborted) {
        fileTally.cancelFile(file);
        fileTally.dropFile(file);
      } else if (outcome.kind === 'session') {
        fileTally.cancelFile(file);
        fileTally.dropFile(file);
        stopWith('session');
      } else if (outcome.kind === 'storage-full') {
        fileTally.failFile(file, 'storage-full');
        stopWith('storage-full');
      } else if (
        outcome.kind === 'retry' &&
        queued.attempt < retryDelaysMs.length
      ) {
        fileTally.cancelFile(file);
        publishNow();
        await wait(retryDelaysMs[queued.attempt], stopController.signal).then(
          () => {
            pending.push({ attempt: queued.attempt + 1, file });
          },
          () => undefined,
        );
      } else {
        fileTally.failFile(file, outcome.reason, outcome.message);
      }
    }

    publishNow();
  };

  return {
    getSnapshot: () => snapshot,
    /** Runs the save to its end and returns the last snapshot. */
    async start(files: readonly File[]): Promise<SaveQueueSnapshot> {
      if (status !== 'idle') {
        throw new Error('This save has already started.');
      }

      const startedAt = now();

      status = 'running';
      tally = createSaveQueueTally(files, startedAt);
      meter = createSaveProgressMeter(startedAt);
      publishNow();

      const pending: QueuedFile<File>[] = files.map((file) => ({
        attempt: 0,
        file,
      }));
      let inFlight = 0;
      const worker = async () => {
        // A worker also waits while another one's file waits for its retry,
        // since that file comes back to the list.
        while (!stopController.signal.aborted) {
          const next = pending.shift();

          if (!next) {
            if (inFlight === 0) {
              return;
            }

            await wait(PUBLISH_INTERVAL_MS, stopController.signal).catch(
              () => undefined,
            );
            continue;
          }

          inFlight += 1;
          await keepWithRetries(next, pending);
          inFlight -= 1;
        }
      };

      await Promise.all(
        Array.from({ length: Math.max(1, concurrency) }, () => worker()),
      );

      pending.forEach(({ file }) => {
        tally?.dropFile(file);
      });
      status = stopController.signal.aborted ? 'stopped' : 'finished';
      publishNow();

      return snapshot;
    },
    stop: () => {
      if (status === 'running') {
        stopWith('user');
      }
    },
    subscribe: (listener: Listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export type SaveQueue<File extends SaveQueueFile = SaveQueueFile> = ReturnType<
  typeof createSaveQueue<File>
>;
