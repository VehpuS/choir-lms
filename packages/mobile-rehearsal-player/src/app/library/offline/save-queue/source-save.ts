import type { DriveAudioSource } from '@org/audio-library-models';

import type { KeepOfflineOptions, KeepOfflineResult } from '../offline-keeping';
import type { OfflineBatchResult } from '../offline-batch';
import { createSaveQueue, type SaveQueue } from './save-queue';
import type { SaveQueueFile, SaveQueueSnapshot } from './save-queue-types';
import { waitFor } from './wait-for';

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

/** Starts keeping `sources` offline and returns the save to follow. */
export const startSourceSave = (
  sources: readonly DriveAudioSource[],
  options: SourceSaveOptions,
): StartedSave => {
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
    now: () => Date.now(),
    setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
    wait: waitFor,
  });
  const files = sources.map((source) => {
    return toSourceSaveFile(source, options.isStored);
  });

  return { finished: queue.start(files), queue };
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
