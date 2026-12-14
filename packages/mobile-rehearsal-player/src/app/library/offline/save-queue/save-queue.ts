import { classifySaveError } from './save-errors';
import { createSaveProgressMeter } from './save-progress-meter';
import type { QueuedFile } from './save-queue-files';
import { createSaveQueueFiles } from './save-queue-files';
import type { SavePauseDependencies } from './save-queue-pause';
import { createSavePause } from './save-queue-pause';
import {
  createSaveQueuePublisher,
  PUBLISH_INTERVAL_MS,
} from './save-queue-publisher';
import { createSaveQueueTally } from './save-queue-tally';
import { watchForStall } from './save-stall-watch';
import type {
  KeepOne,
  SaveCarry,
  SaveQueueFile,
  SaveQueueSnapshot,
  SaveStartOptions,
  SaveStopReason,
} from './save-queue-types';

/** Files fetched at once; enough to be quick without flooding the connection. */
export const SAVE_QUEUE_CONCURRENCY = 3;
/** Waits before each retry of a file that failed for a passing reason. */
export const SAVE_RETRY_DELAYS_MS: readonly number[] = [2_000, 8_000, 30_000];
export type SaveQueueDependencies<File extends SaveQueueFile> =
  SavePauseDependencies & {
    concurrency?: number;
    keepOne: KeepOne<File>;
    now: () => number;
    retryDelaysMs?: readonly number[];
    /** No progress this long gives a file up for a retry (`SAVE_STALL_MS`). */
    stallMs?: number;
    /** Resolves after `delayMs`, or rejects at once when `signal` aborts. */
    wait: (delayMs: number, signal: AbortSignal) => Promise<void>;
    setTimer: (callback: () => void, delayMs: number) => unknown;
    clearTimer: (handle: unknown) => void;
    /** A file joined the save (true) or left it, kept, failed or removed. */
    onFileWaiting?: (file: File, isWaiting: boolean) => void;
  };

/**
 * Keeps a list of files offline a few at a time and reports how far it has
 * got. One failing file never stops the rest; a file that failed for a passing
 * reason (the connection, a busy server) is tried again later. An ended Drive
 * session or a full device stops the whole save, since every later file would
 * fail the same way, unless the queue was given a way to wait: then a lost
 * connection or an ended session pauses the save until it can go on. `stop`
 * cancels what is left; kept files stay kept. Files can join a running save
 * with `add`, and one waiting or downloading file can leave with `cancelFile`.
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
  const stopController = new AbortController();
  let tally: ReturnType<typeof createSaveQueueTally<File>> | null = null;
  let meter: ReturnType<typeof createSaveProgressMeter> | null = null;
  let stopReason: SaveStopReason | undefined;
  let status: SaveQueueSnapshot['status'] = 'idle';
  const queued = createSaveQueueFiles<File>(dependencies.onFileWaiting);
  const pause = createSavePause({
    dependencies,
    onChange: () => {
      publishNow();
    },
    onResume: () => {
      meter?.reset(now(), tally?.read().bytes.done ?? 0);
      publishNow();
    },
    signal: stopController.signal,
  });

  const buildSnapshot = (previous: SaveQueueSnapshot): SaveQueueSnapshot => {
    if (!tally || !meter) {
      return previous;
    }

    const counts = tally.read();
    const pauseReason = status === 'running' ? pause.getReason() : undefined;
    const shownStatus = pauseReason ? 'paused' : status;
    const isMoving = shownStatus === 'running';
    const reading = meter.read({
      canEstimate: isMoving && counts.canEstimate,
      doneBytes: counts.bytes.done,
      nowMs: now(),
      remainingBytes: Math.max(0, counts.bytes.total - counts.bytes.done),
    });

    return {
      ...counts.snapshot,
      bytesPerSecond: isMoving ? reading.bytesPerSecond : undefined,
      pauseReason,
      secondsLeft: isMoving ? reading.secondsLeft : undefined,
      status: shownStatus,
      stopReason,
    };
  };

  const publisher = createSaveQueuePublisher({
    build: buildSnapshot,
    clearTimer: dependencies.clearTimer,
    setTimer: dependencies.setTimer,
  });
  const { publishNow, publishSoon } = publisher;

  const stopWith = (reason: SaveStopReason) => {
    stopReason ??= reason;
    stopController.abort();
  };

  /** Puts a file back at the front to try once the pause ends. */
  const pauseFor = (
    reason: 'offline' | 'session',
    entry: QueuedFile<File>,
  ): boolean => {
    if (!pause.pause(reason)) {
      return false;
    }

    tally?.cancelFile(entry.file);
    queued.requeue(entry, true);

    return true;
  };

  const keepWithRetries = async (entry: QueuedFile<File>) => {
    const { file } = entry;
    const fileTally = tally;
    const controller = new AbortController();
    const stopFile = () => {
      controller.abort();
    };

    if (!fileTally) {
      return;
    }

    stopController.signal.addEventListener('abort', stopFile);
    queued.track(file.driveFileId, controller);
    fileTally.startFile(file);
    publishNow();

    try {
      const result = await watchForStall(
        (onActivity) =>
          keepOne(file, {
            onProgress: (receivedBytes, totalBytes) => {
              onActivity();
              fileTally.progressFile(file, receivedBytes, totalBytes);
              publishSoon();
            },
            signal: controller.signal,
          }),
        {
          clearTimer: dependencies.clearTimer,
          onStall: stopFile,
          setTimer: dependencies.setTimer,
          stallMs: dependencies.stallMs,
        },
      );

      if (result === 'not-stored') {
        fileTally.failFile(file, 'storage-full');
        stopWith('storage-full');
      } else {
        fileTally.keepFile(file, result === 'kept-partial');
      }
      queued.leave(file);
    } catch (error) {
      const outcome = classifySaveError(error);

      if (queued.wasCancelled(file.driveFileId)) {
        fileTally.removeFile(file);
      } else if (queued.wasHeld(file.driveFileId)) {
        // Held by the person: it starts again from the front once released.
        fileTally.cancelFile(file);
        queued.requeue(entry, true);
      } else if (outcome.kind === 'abort' || stopController.signal.aborted) {
        fileTally.cancelFile(file);
        fileTally.dropFile(file);
      } else if (outcome.kind === 'session') {
        if (!pauseFor('session', entry)) {
          fileTally.cancelFile(file);
          fileTally.dropFile(file);
          stopWith('session');
        }
      } else if (outcome.kind === 'storage-full') {
        fileTally.failFile(file, 'storage-full');
        stopWith('storage-full');
      } else if (pause.isOffline() && pauseFor('offline', entry)) {
        // Without a connection any failure is likely the connection's, so it
        // waits with the others for it; no attempt used up.
      } else if (
        outcome.kind === 'retry' &&
        entry.attempt < retryDelaysMs.length
      ) {
        fileTally.cancelFile(file);
        publishNow();
        await wait(retryDelaysMs[entry.attempt], stopController.signal).then(
          () => {
            queued.requeue({ attempt: entry.attempt + 1, file }, false);
          },
          () => undefined,
        );
      } else {
        fileTally.failFile(file, outcome.reason, outcome.message);
      }

      if (!queued.isPending(file)) {
        queued.leave(file);
      }
    } finally {
      stopController.signal.removeEventListener('abort', stopFile);
      queued.untrack(file.driveFileId);
    }

    publishNow();
  };

  return {
    /**
     * Adds files to a running save, skipping any it already has. Returns the
     * files added, or null when the save is not running.
     */
    add(files: readonly File[]): File[] | null {
      if (status !== 'running' || stopController.signal.aborted) {
        return null;
      }

      const added = queued.enqueue(files);

      tally?.addFiles(added);
      publishNow();

      return added;
    },
    /** Takes one file out of the save; true when it was in it. */
    cancelFile(driveFileId: string): boolean {
      const waiting = queued.takePending(driveFileId);

      if (!waiting) {
        return queued.abortFile(driveFileId);
      }

      tally?.removeFile(waiting);
      queued.leave(waiting);
      publishNow();

      return true;
    },
    getSnapshot: publisher.getSnapshot,
    /** True while the file waits or downloads in this save. */
    has: queued.has,
    /** Holds the save: downloads stop and start again on `resumeByUser`. */
    pauseByUser(): boolean {
      if (status !== 'running' || !pause.holdByUser()) {
        return false;
      }

      queued.abortForHold();

      return true;
    },
    resumeByUser: (): boolean => pause.releaseByUser(),
    /** What is left and what is done, for picking the save up later. */
    readJob: (): {
      carried: SaveCarry | undefined;
      files: File[];
      isPausedByUser: boolean;
    } => ({
      carried: tally?.readCarry(),
      files: queued.remaining(),
      isPausedByUser: pause.isHeld(),
    }),
    /** Runs the save to its end and returns the last snapshot. */
    async start(
      files: readonly File[],
      options: SaveStartOptions = {},
    ): Promise<SaveQueueSnapshot> {
      if (status !== 'idle') {
        throw new Error('This save has already started.');
      }

      const startedAt = now();

      status = 'running';
      tally = createSaveQueueTally<File>([], startedAt);
      meter = createSaveProgressMeter(startedAt);

      if (options.carried) {
        tally.carryOver(options.carried);
      }

      if (options.startPaused) {
        pause.holdByUser();
      }

      const unique = queued.enqueue(files);

      tally.addFiles(unique);
      publishNow();

      let inFlight = 0;
      const worker = async () => {
        // A worker also waits while another one's file waits for its retry,
        // since that file comes back to the list.
        while (!stopController.signal.aborted) {
          await pause.whenResumed();

          if (stopController.signal.aborted) {
            return;
          }

          const next = queued.next();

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
          await keepWithRetries(next);
          inFlight -= 1;
        }
      };

      await Promise.all(
        Array.from({ length: Math.max(1, concurrency) }, () => worker()),
      );

      queued.drain().forEach((file) => {
        tally?.dropFile(file);
      });
      status = stopController.signal.aborted ? 'stopped' : 'finished';
      publishNow();

      return publisher.getSnapshot();
    },
    stop: () => {
      if (status === 'running') {
        stopWith('user');
      }
    },
    subscribe: publisher.subscribe,
  };
};

export type SaveQueue<File extends SaveQueueFile = SaveQueueFile> = ReturnType<
  typeof createSaveQueue<File>
>;
