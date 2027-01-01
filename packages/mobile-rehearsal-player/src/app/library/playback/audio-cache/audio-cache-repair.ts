import type { AudioStore } from './audio-store-types';
import { isLibraryScoreOwnerId } from './library-score-owner';

export type AudioCacheRepairResult = {
  /** Kept tracks whose bytes were missing, so they can be kept again. */
  keptTracksRemoved: string[];
  /** How many stored files were removed in all. */
  removed: number;
};

/**
 * The launch check of the persistent audio cache: the store's own repair
 * (an entry without its bytes, bytes without an entry), then score files no
 * kept track uses any more, which a track removed that way leaves behind.
 * Never throws: what cannot be checked now is checked at the next launch.
 */
export const repairAudioCache = async (
  store: AudioStore,
): Promise<AudioCacheRepairResult> => {
  let removed = 0;
  const keptTracksRemoved: string[] = [];

  try {
    const before = await store.list();
    const repaired = (await store.repair?.())?.removed ?? [];

    removed += repaired.length;
    keptTracksRemoved.push(
      ...before
        .filter(
          (entry) =>
            entry.pinned &&
            entry.kind !== 'score' &&
            repaired.includes(entry.driveFileId),
        )
        .map((entry) => entry.driveFileId),
    );

    const entries = await store.list();
    const keptTracks = new Set(
      entries
        .filter((entry) => entry.pinned && entry.kind !== 'score')
        .map((entry) => entry.driveFileId),
    );

    for (const entry of entries) {
      // A score stored before owners were recorded is left as it is.
      if (entry.kind !== 'score' || !entry.ownerIds) {
        continue;
      }

      // The library's own kept scores are checked against its records, which
      // this store does not hold (`releaseUnsavedSheetMusic`).
      const ownerIds = entry.ownerIds.filter(
        (id) => keptTracks.has(id) || isLibraryScoreOwnerId(id),
      );

      if (ownerIds.length === 0) {
        await store.remove(entry.driveFileId);
        removed += 1;
      } else if (ownerIds.length !== entry.ownerIds.length) {
        const record = await store.read(entry.driveFileId);

        if (record) {
          await store.write({ ...record.entry, ownerIds }, record.blob);
        }
      }
    }
  } catch {
    // What could not be checked now is checked at the next launch.
  }

  return { keptTracksRemoved, removed };
};
