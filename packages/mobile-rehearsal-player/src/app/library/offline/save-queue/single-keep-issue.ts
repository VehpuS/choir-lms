import type { SaveQueueSnapshot } from './save-queue-types';

export const NOT_STORED_MESSAGE =
  'This device could not store the file. Its storage may be full.';
/** The track is kept; only some of its score files are not (see `createOfflineIssue`). */
export const SCORES_SKIPPED_MESSAGE =
  'Some of its sheet music could not be kept offline.';
export const SESSION_ENDED_MESSAGE = 'Reconnect Google Drive and try again.';
const FAILED_MESSAGE = 'The file could not be kept offline. Try again.';

/**
 * What to tell the person about one file's `Keep offline` once the save it
 * ran in has ended, or null when there is nothing to say (kept, or stopped
 * on purpose).
 */
export const describeSingleKeepIssue = (
  snapshot: SaveQueueSnapshot,
  driveFileId: string,
  { isKept }: { isKept: boolean },
): string | null => {
  if (isKept) {
    return snapshot.scoresSkippedFileIds.includes(driveFileId)
      ? SCORES_SKIPPED_MESSAGE
      : null;
  }

  const failure = snapshot.failures.find(
    (each) => each.driveFileId === driveFileId,
  );

  if (failure?.reason === 'storage-full') {
    return NOT_STORED_MESSAGE;
  }

  if (failure) {
    return failure.message ?? FAILED_MESSAGE;
  }

  if (snapshot.stopReason === 'session') {
    return SESSION_ENDED_MESSAGE;
  }

  if (snapshot.stopReason === 'storage-full') {
    return NOT_STORED_MESSAGE;
  }

  return null;
};
