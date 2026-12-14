import type { DriveAudioSource } from '@org/audio-library-models';

import type { KeepOfflineOptions, KeepOfflineResult } from '../offline-keeping';
import type { OfflineBatchResult } from '../offline-batch';
import { createSaveQueue, type SaveQueue } from './save-queue';
import type {
  SaveQueueFile,
  SaveQueueSnapshot,
  SaveStartOptions,
} from './save-queue-types';
import { waitFor } from './wait-for';
import {
  isBrowserOnline,
  waitForNewSession,
  waitForOnline,
} from './wait-for-connection';

const UNAUTHORIZED_STATUS = 401;
const RECONNECT_MESSAGE = 'Reconnect Google Drive and try again.';

/** A library file in a save, with the source its keep needs. */
export type SourceSaveFile = SaveQueueFile & { source: DriveAudioSource };

export type StartedSave = {
  finished: Promise<SaveQueueSnapshot>;
  queue: SaveQueue<SourceSaveFile>;
};

type SourceSaveOptions = {
  /** Read for every file, so a reconnect during a save is used at once. */
  getAccessToken: () => string | undefined;
  /** Whether the file is stored already (then keeping it only pins it). */
  isStored: (driveFileId: string) => boolean;
  keepSource: (
    source: DriveAudioSource,
    accessToken: string,
    options: KeepOfflineOptions,
  ) => Promise<KeepOfflineResult>;
  /** Shows a file as waiting its turn until the returned function runs. */
  markQueued?: (driveFileId: string) => () => void;
};

const createSessionEndedError = () => {
  const error = new Error(RECONNECT_MESSAGE) as Error & { status: number };

  error.status = UNAUTHORIZED_STATUS;

  return error;
};

export const toSourceSaveFile = (
  source: DriveAudioSource,
  isStored: (driveFileId: string) => boolean,
): SourceSaveFile => ({
  alreadyStored: isStored(source.driveFileId),
  driveFileId: source.driveFileId,
  name: source.name,
  sizeBytes: source.sizeBytes,
  source,
});

/**
 * Starts keeping `sources` offline and returns the save to follow. The save
 * pauses while the browser is offline and while the Drive session has ended,
 * and goes on by itself once it can.
 */
export const startSourceSave = (
  sources: readonly DriveAudioSource[],
  options: SourceSaveOptions,
  startOptions: SaveStartOptions = {},
): StartedSave => {
  const clearQueued = new Map<string, () => void>();
  const queue = createSaveQueue<SourceSaveFile>({
    clearTimer: (handle) => {
      clearTimeout(handle as ReturnType<typeof setTimeout>);
    },
    keepOne: async (file, keepOptions) => {
      const accessToken = options.getAccessToken();

      if (!accessToken) {
        throw createSessionEndedError();
      }

      return options.keepSource(file.source, accessToken, keepOptions);
    },
    isOnline: () => isBrowserOnline(),
    now: () => Date.now(),
    onFileWaiting: (file, isWaiting) => {
      if (isWaiting && options.markQueued) {
        clearQueued.set(file.driveFileId, options.markQueued(file.driveFileId));
      } else if (!isWaiting) {
        clearQueued.get(file.driveFileId)?.();
        clearQueued.delete(file.driveFileId);
      }
    },
    setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
    wait: waitFor,
    waitForOnline: (signal) => waitForOnline(signal),
    waitForSession: (signal) =>
      waitForNewSession(options.getAccessToken, signal),
  });
  const files = sources.map((source) => {
    return toSourceSaveFile(source, options.isStored);
  });

  return { finished: queue.start(files, startOptions), queue };
};

/** The older one-line result, for callers that report only the end. */
export const toOfflineBatchResult = (
  snapshot: SaveQueueSnapshot,
): OfflineBatchResult => {
  const { files, failures } = snapshot;
  const notStored = failures.filter(
    ({ reason }) => reason === 'storage-full',
  ).length;
  const sessionEnded = snapshot.stopReason === 'session';
  // Files a stopped save never reached count as not kept.
  const failed = files.total - files.kept - notStored;
  const firstError = sessionEnded
    ? RECONNECT_MESSAGE
    : failures.find(({ message }) => message !== undefined)?.message;

  return {
    failed,
    ...(firstError ? { firstError } : {}),
    kept: files.kept,
    notStored,
    ...(files.scoresSkipped > 0 ? { scoresSkipped: files.scoresSkipped } : {}),
  };
};

/**
 * The one-line result for some of a save's files: a keep that joined a
 * running save reports only its own files. `isKept` reads each file's state
 * once the save has ended.
 */
export const toOfflineBatchResultFor = (
  snapshot: SaveQueueSnapshot,
  driveFileIds: readonly string[],
  isKept: (driveFileId: string) => boolean,
): OfflineBatchResult => {
  const ids = new Set(driveFileIds);
  const failures = snapshot.failures.filter(({ driveFileId }) =>
    ids.has(driveFileId),
  );
  const kept = driveFileIds.filter(isKept).length;
  const notStored = failures.filter(
    ({ reason }) => reason === 'storage-full',
  ).length;
  const scoresSkipped = snapshot.scoresSkippedFileIds.filter((id) =>
    ids.has(id),
  ).length;
  const firstError =
    snapshot.stopReason === 'session'
      ? RECONNECT_MESSAGE
      : failures.find(({ message }) => message !== undefined)?.message;

  return {
    failed: Math.max(0, driveFileIds.length - kept - notStored),
    ...(firstError ? { firstError } : {}),
    kept,
    notStored,
    ...(scoresSkipped > 0 ? { scoresSkipped } : {}),
  };
};
