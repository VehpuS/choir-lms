import type {
  SaveCarry,
  SaveFailure,
  SaveFailureReason,
  SaveQueueFile,
  SaveQueueSnapshot,
} from './save-queue-types';

type FileProgress = {
  receivedBytes: number;
  /** The size the response gave, for a file the library had no size for. */
  reportedBytes: number | null;
};

const sizeKnown = (file: SaveQueueFile) => file.sizeBytes !== undefined;

/**
 * Counts what a save has done: files kept, failed and downloading, and bytes
 * done against the bytes to download. A file already stored adds a file but
 * no bytes (keeping it only pins it). A failed file's bytes leave the total,
 * so a finished save always reaches its total.
 */
export const createSaveQueueTally = <File extends SaveQueueFile>(
  files: readonly File[],
  startedAt: number,
) => {
  const downloading = new Map<File, FileProgress>();
  const failures: SaveFailure[] = [];
  const scoresSkippedFileIds: string[] = [];
  let fileTotal = 0;
  let keptCount = 0;
  let keptBytes = 0;
  let totalBytes = 0;
  // Files whose size is still unknown; each leaves once its size is known.
  const unknownSize = new Set<File>();

  const countIn = (added: readonly File[]) => {
    fileTotal += added.length;
    added
      .filter((file) => !file.alreadyStored)
      .forEach((file) => {
        if (sizeKnown(file)) {
          totalBytes += file.sizeBytes ?? 0;
        } else {
          unknownSize.add(file);
        }
      });
  };

  countIn(files);

  const learnSize = (file: File, bytes: number) => {
    if (unknownSize.delete(file)) {
      totalBytes += bytes;
    }
  };

  const settle = (file: File) => {
    const progress = downloading.get(file);

    downloading.delete(file);

    return progress;
  };

  /** Takes a file that never finished out of the bytes still to download. */
  const takeOutBytes = (file: File) => {
    if (!unknownSize.delete(file)) {
      totalBytes -= file.alreadyStored ? 0 : (file.sizeBytes ?? 0);
    }
  };

  return {
    /** What an earlier run of this save did, counted as done. */
    carryOver(carried: SaveCarry) {
      fileTotal += carried.kept + carried.failures.length;
      keptCount += carried.kept;
      keptBytes += carried.keptBytes;
      totalBytes += carried.keptBytes;
      failures.push(...carried.failures);
      scoresSkippedFileIds.push(...carried.scoresSkippedFileIds);
    },
    /** What this save has done, for a later run to carry on from. */
    readCarry: (): SaveCarry => ({
      failures: [...failures],
      kept: keptCount,
      keptBytes,
      scoresSkippedFileIds: [...scoresSkippedFileIds],
    }),
    /** Files joining a running save. */
    addFiles(added: readonly File[]) {
      countIn(added);
    },
    startFile(file: File) {
      downloading.set(file, { receivedBytes: 0, reportedBytes: null });
    },
    progressFile(file: File, receivedBytes: number, total: number | null) {
      const progress = downloading.get(file);

      if (!progress) {
        return;
      }

      progress.receivedBytes = receivedBytes;

      if (total !== null && progress.reportedBytes === null) {
        progress.reportedBytes = total;
        learnSize(file, total);
      }
    },
    keepFile(file: File, skippedScores: boolean) {
      const progress = settle(file);

      keptCount += 1;

      if (skippedScores) {
        scoresSkippedFileIds.push(file.driveFileId);
      }

      if (file.alreadyStored) {
        return;
      }

      const bytes =
        file.sizeBytes ??
        progress?.reportedBytes ??
        progress?.receivedBytes ??
        0;

      learnSize(file, bytes);
      keptBytes += bytes;
    },
    failFile(file: File, reason: SaveFailureReason, message?: string) {
      settle(file);
      failures.push({
        driveFileId: file.driveFileId,
        message,
        name: file.name,
        reason,
      });
      takeOutBytes(file);
    },
    /** The file goes back to waiting (a retry) or is left as it was (stop). */
    cancelFile(file: File) {
      settle(file);
    },
    /** A file that never ran because the save stopped. */
    dropFile(file: File) {
      takeOutBytes(file);
    },
    /** A file taken out of the save (removed from offline while waiting). */
    removeFile(file: File) {
      settle(file);
      takeOutBytes(file);
      fileTotal -= 1;
    },
    read() {
      const inFlightBytes = [...downloading.values()].reduce((sum, file) => {
        return sum + file.receivedBytes;
      }, 0);
      const done = keptBytes + inFlightBytes;
      const remainingFiles = fileTotal - keptCount - failures.length;
      const snapshot: Omit<SaveQueueSnapshot, 'status'> = {
        bytes: {
          done,
          total: Math.max(totalBytes, done),
          unknownSizeFiles: unknownSize.size,
        },
        current: [...downloading.keys()].map((file) => file.name),
        failures: [...failures],
        files: {
          downloading: downloading.size,
          failed: failures.length,
          kept: keptCount,
          scoresSkipped: scoresSkippedFileIds.length,
          total: fileTotal,
        },
        scoresSkippedFileIds: [...scoresSkippedFileIds],
        startedAt,
      };

      return {
        bytes: snapshot.bytes,
        // Too many unknown sizes make any estimate a guess.
        canEstimate: unknownSize.size * 2 <= remainingFiles,
        snapshot,
      };
    },
  };
};
