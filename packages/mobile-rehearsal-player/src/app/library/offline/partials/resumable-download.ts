import type { PartialStore } from './partial-store-types';

/** Files at least this big keep their received part as they download. */
export const RESUMABLE_MIN_BYTES = 8 * 1024 * 1024;
/** How much is received between two stored parts. */
export const CHECKPOINT_BYTES = 4 * 1024 * 1024;

/**
 * What a download needs to continue a file part way: the bytes stored so far
 * and a place to add more. One per file and Drive version.
 */
export type ResumableDownload = {
  /** The stored start of the file, or null to download from the beginning. */
  load: () => Promise<{ parts: Blob[]; receivedBytes: number } | null>;
  /** Stores the next received part; never throws. */
  checkpoint: (part: Blob, receivedBytes: number) => Promise<void>;
  /** Drops the stored part (the file is stored, or the range was refused). */
  discard: () => Promise<void>;
};

/**
 * Ties a file's download to the part-way store. A stored part from another
 * Drive version is dropped before anything is asked for, so a changed file
 * always downloads whole.
 */
export const createResumableDownload = (
  store: PartialStore,
  driveFileId: string,
  version: string,
): ResumableDownload => ({
  async checkpoint(part, receivedBytes) {
    try {
      await store.append(driveFileId, version, part, receivedBytes);
    } catch {
      // A part that cannot be stored only costs the resume, never the keep.
    }
  },
  async discard() {
    try {
      await store.remove(driveFileId);
    } catch {
      // As above.
    }
  },
  async load() {
    try {
      const stored = await store.read(driveFileId);

      if (!stored) {
        return null;
      }

      if (stored.version !== version || stored.receivedBytes <= 0) {
        await store.remove(driveFileId);

        return null;
      }

      return { parts: stored.parts, receivedBytes: stored.receivedBytes };
    } catch {
      return null;
    }
  },
});
