const isKey = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

type FileLike = {
  driveFileId?: unknown;
  partCount?: unknown;
  receivedBytes?: unknown;
  version?: unknown;
} | null;

/**
 * What a part-way store should drop after an interrupted save: a file whose
 * record is unreadable or whose parts are not all stored (it could only ever
 * restart, while its parts kept taking space and counting in the figures),
 * and every part no remaining file owns. Part keys are `<file id>:<index>`.
 */
export const planPartialStoreRepair = (
  files: readonly unknown[],
  partKeys: readonly unknown[],
): { files: string[]; parts: string[] } => {
  const stored = new Set(partKeys.filter(isKey));
  const keepParts = new Set<string>();
  const removeFiles: string[] = [];

  for (const value of files) {
    const file = value as FileLike;
    const id = file?.driveFileId;

    if (!isKey(id)) {
      continue;
    }

    const partCount = file?.partCount;
    const isReadable =
      typeof partCount === 'number' &&
      Number.isInteger(partCount) &&
      partCount > 0 &&
      typeof file?.receivedBytes === 'number' &&
      file.receivedBytes > 0 &&
      typeof file.version === 'string';
    const keys = isReadable
      ? Array.from({ length: partCount }, (_, index) => `${id}:${index}`)
      : [];

    if (!isReadable || keys.some((key) => !stored.has(key))) {
      removeFiles.push(id);
      continue;
    }

    keys.forEach((key) => keepParts.add(key));
  }

  return {
    files: removeFiles.sort(),
    parts: [...stored].filter((key) => !keepParts.has(key)).sort(),
  };
};
