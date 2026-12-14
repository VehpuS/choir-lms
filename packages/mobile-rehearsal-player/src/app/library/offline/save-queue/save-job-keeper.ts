import type { SaveQueue } from './save-queue';
import type { SaveCarry, SaveQueueFile } from './save-queue-types';
import type { SaveJobRecord, SaveJobStorage } from './save-job-record';
import {
  clearSaveJob,
  isSaveJobFree,
  readSaveJob,
  SAVE_JOB_HEARTBEAT_MS,
  writeSaveJob,
} from './save-job-record';

/** Files finishing are written down at most this often. */
export const SAVE_JOB_WRITE_INTERVAL_MS = 2_000;

const NOTHING_CARRIED: SaveCarry = {
  failures: [],
  kept: 0,
  keptBytes: 0,
  scoresSkippedFileIds: [],
};

export type SaveJobKeeperDependencies = {
  now: () => number;
  /** This tab's id, kept in the record so another tab leaves the save alone. */
  ownerId: string;
  setInterval: (callback: () => void, delayMs: number) => unknown;
  clearInterval: (handle: unknown) => void;
  /** Null where there is no storage: the save then simply is not resumable. */
  storage: SaveJobStorage | null;
};

/**
 * Writes down the running save so a later launch can pick it up: the files
 * left, what is done, and whether the person held it. It writes when files
 * finish (at most every 2 s), at once when the save is held or released, and
 * every 5 s regardless, which tells other tabs this one is still running it.
 */
export const createSaveJobKeeper = (
  dependencies: SaveJobKeeperDependencies,
) => {
  const { now, ownerId, storage } = dependencies;
  let following: {
    queue: SaveQueue<SaveQueueFile>;
    stop: () => void;
  } | null = null;

  const write = (queue: SaveQueue<SaveQueueFile>) => {
    if (!storage) {
      return;
    }

    const job = queue.readJob();
    const record: SaveJobRecord = {
      carried: job.carried ?? NOTHING_CARRIED,
      files: job.files.map(({ driveFileId, name, sizeBytes }) => ({
        driveFileId,
        name,
        ...(sizeBytes !== undefined ? { sizeBytes } : {}),
      })),
      heartbeatAt: now(),
      isPausedByUser: job.isPausedByUser,
      ownerId,
      version: 1,
    };

    writeSaveJob(storage, record);
  };

  const unfollow = () => {
    following?.stop();
    following = null;
  };

  return {
    /** Starts writing down `queue`, the save this tab now runs. */
    follow(queue: SaveQueue<SaveQueueFile>) {
      unfollow();

      if (!storage) {
        return;
      }

      let lastWrittenAt = now();
      let isDirty = false;
      let lastStatus = '';
      const writeNow = () => {
        isDirty = false;
        lastWrittenAt = now();
        write(queue);
      };
      const unsubscribe = queue.subscribe(() => {
        const { pauseReason, status } = queue.getSnapshot();
        const shown = `${status}:${pauseReason ?? ''}`;

        if (
          shown !== lastStatus &&
          (status === 'running' || status === 'paused')
        ) {
          lastStatus = shown;
          writeNow();
        } else {
          isDirty = true;
        }
      });
      const timer = dependencies.setInterval(() => {
        const sinceWrite = now() - lastWrittenAt;

        if (
          (isDirty && sinceWrite >= SAVE_JOB_WRITE_INTERVAL_MS) ||
          sinceWrite >= SAVE_JOB_HEARTBEAT_MS
        ) {
          writeNow();
        }
      }, SAVE_JOB_WRITE_INTERVAL_MS);

      writeNow();
      following = {
        queue,
        stop: () => {
          unsubscribe();
          dependencies.clearInterval(timer);
        },
      };
    },
    /** The save finished or was stopped: nothing is left to resume. */
    end(queue: SaveQueue<SaveQueueFile>) {
      if (following?.queue !== queue) {
        return;
      }

      unfollow();

      if (storage) {
        clearSaveJob(storage);
      }
    },
    /** Forgets any unfinished save, this tab's or not (Clear all, sign-out). */
    discard() {
      unfollow();

      if (storage) {
        clearSaveJob(storage);
      }
    },
    /**
     * The page is going away (reload, close): the latest state is written and
     * marked free, so the next launch picks the save up at once.
     */
    release() {
      if (!following || !storage) {
        return;
      }

      write(following.queue);

      const record = readSaveJob(storage);

      if (record) {
        writeSaveJob(storage, { ...record, heartbeatAt: 0 });
      }
    },
    read: (): SaveJobRecord | null => (storage ? readSaveJob(storage) : null),
    /** True when no other open tab is running `record`'s save. */
    isFree: (record: SaveJobRecord) => isSaveJobFree(record, ownerId, now()),
  };
};

export type SaveJobKeeper = ReturnType<typeof createSaveJobKeeper>;
