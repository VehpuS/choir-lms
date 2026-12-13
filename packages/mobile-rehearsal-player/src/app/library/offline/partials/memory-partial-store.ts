import type { PartialFile, PartialStore } from './partial-store-types';

/** A part-way store held in memory: the reference for the IndexedDB one. */
export const createMemoryPartialStore = (): PartialStore & {
  files: Map<string, PartialFile>;
} => {
  const files = new Map<string, PartialFile>();

  return {
    async append(driveFileId, version, part, receivedBytes) {
      const current = files.get(driveFileId);
      const parts =
        current && current.version === version
          ? [...current.parts, part]
          : [part];

      files.set(driveFileId, { driveFileId, parts, receivedBytes, version });
    },
    async clear() {
      files.clear();
    },
    files,
    async read(driveFileId) {
      return files.get(driveFileId) ?? null;
    },
    async remove(driveFileId) {
      files.delete(driveFileId);
    },
    async totalBytes() {
      return [...files.values()].reduce(
        (sum, file) => sum + file.receivedBytes,
        0,
      );
    },
  };
};
