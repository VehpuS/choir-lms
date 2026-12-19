import {
  debugLogId,
  withoutNames,
  type DebugLogData,
} from '../../../components/debug-log/debug-log-core';
import {
  IDLE_SAVE_QUEUE_SNAPSHOT,
  type SaveQueueSnapshot,
} from './save-queue-types';

/**
 * What the debug log says about keeping files offline (in-app-debug-log F1):
 * a save starting, pausing and why, files joining, each file that failed and
 * why, and how it ended. Files are named by a short hash of their Drive id,
 * and a failure's message has the file's name cut out. Progress itself is not
 * written: it arrives several times a second and the end says how much moved.
 */

export const SAVE_LOG_AREA = 'offline-save';

export type SaveLogEvent = { event: string; data: DebugLogData };

type RecordEvent = (area: string, event: string, data?: DebugLogData) => void;

const describeProgress = (snapshot: SaveQueueSnapshot): DebugLogData => ({
  kept: snapshot.files.kept,
  failed: snapshot.files.failed,
  total: snapshot.files.total,
  bytesDone: snapshot.bytes.done,
  bytesTotal: snapshot.bytes.total,
});

/** The events between two snapshots of one save, oldest first. */
export const describeSaveQueueChange = (
  previous: SaveQueueSnapshot,
  next: SaveQueueSnapshot,
): SaveLogEvent[] => {
  const events: SaveLogEvent[] = [];

  if (next.files.total > previous.files.total && previous.status !== 'idle') {
    events.push({
      event: 'files-added',
      data: {
        added: next.files.total - previous.files.total,
        total: next.files.total,
      },
    });
  }

  for (const failure of next.failures.slice(previous.failures.length)) {
    events.push({
      event: 'file-failed',
      data: {
        file: debugLogId(failure.driveFileId),
        reason: failure.reason,
        error: failure.message
          ? withoutNames(failure.message, [failure.name])
          : null,
      },
    });
  }

  if (
    next.status !== previous.status ||
    next.pauseReason !== previous.pauseReason
  ) {
    events.push({
      event: 'status',
      data: {
        status: next.status,
        pauseReason: next.pauseReason ?? null,
        stopReason: next.stopReason ?? null,
        ...describeProgress(next),
      },
    });
  }

  return events;
};

/** The parts of a save the log reads. */
type FollowedQueue = {
  getSnapshot: () => SaveQueueSnapshot;
  subscribe: (listener: () => void) => () => void;
};

type SessionLike = {
  getState: () => { queue: FollowedQueue | null; resumed: boolean };
  subscribe: (listener: () => void) => () => void;
};

/**
 * Follows the app's one save session: each save as it starts, and its
 * changes until it ends. Returns a function that stops following.
 */
export const followSaveSessionInLog = (
  session: SessionLike,
  record: RecordEvent,
): (() => void) => {
  let followed: FollowedQueue | null = null;
  let previous: SaveQueueSnapshot = IDLE_SAVE_QUEUE_SNAPSHOT;
  let stopFollowingQueue: (() => void) | null = null;

  const onQueueChange = () => {
    if (!followed) {
      return;
    }

    const next = followed.getSnapshot();

    describeSaveQueueChange(previous, next).forEach(({ event, data }) => {
      record(SAVE_LOG_AREA, event, data);
    });
    previous = next;
  };

  const onSessionChange = () => {
    const { queue, resumed } = session.getState();

    if (queue === followed) {
      return;
    }

    // The ended save's last change, if it was not handed over yet.
    onQueueChange();
    stopFollowingQueue?.();
    stopFollowingQueue = null;
    followed = queue;
    previous = IDLE_SAVE_QUEUE_SNAPSHOT;

    if (!queue) {
      return;
    }

    record(SAVE_LOG_AREA, 'save-started', {
      resumed,
      files: queue.getSnapshot().files.total,
    });
    stopFollowingQueue = queue.subscribe(onQueueChange);
    onQueueChange();
  };

  const stopFollowingSession = session.subscribe(onSessionChange);

  onSessionChange();

  return () => {
    stopFollowingSession();
    stopFollowingQueue?.();
  };
};
