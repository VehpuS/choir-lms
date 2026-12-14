const isKey = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0;

/**
 * The stored files that cannot be used and should go: an entry whose bytes
 * are missing (it would show as kept yet never play), bytes with no entry (an
 * interrupted write that only took up space), and an entry that is unreadable
 * or claims no bytes. Each id is listed once.
 */
export const planAudioStoreRepair = (
  entries: readonly unknown[],
  blobKeys: readonly unknown[],
): string[] => {
  const withBytes = new Set(blobKeys.filter(isKey));
  const withEntry = new Set<string>();
  const remove = new Set<string>();

  for (const value of entries) {
    const entry = value as {
      driveFileId?: unknown;
      sizeBytes?: unknown;
      sourceVersion?: unknown;
    } | null;
    const id = entry?.driveFileId;

    if (!isKey(id)) {
      continue;
    }

    withEntry.add(id);

    const isUsable =
      typeof entry?.sizeBytes === 'number' &&
      entry.sizeBytes > 0 &&
      typeof entry.sourceVersion === 'string';

    if (!isUsable || !withBytes.has(id)) {
      remove.add(id);
    }
  }

  for (const id of withBytes) {
    if (!withEntry.has(id)) {
      remove.add(id);
    }
  }

  return [...remove].sort();
};
