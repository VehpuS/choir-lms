import type {
  SaveCarry,
  SaveFailure,
  SaveFailureReason,
} from './save-queue-types';

/** Where the unfinished save is kept between launches (web only). */
export const SAVE_JOB_KEY = 'choirlms.offline-save-queue.v1';
/** How often the tab running the save says it still is. */
export const SAVE_JOB_HEARTBEAT_MS = 5_000;
/** A save whose tab has been silent this long is free to pick up. */
export const SAVE_JOB_STALE_MS = 15_000;

/** A file still to keep, with what is needed to find it in the library. */
export type SaveJobFile = {
  driveFileId: string;
  name: string;
  sizeBytes?: number;
};

export type SaveJobRecord = {
  carried: SaveCarry;
  files: SaveJobFile[];
  /** When the tab running the save last wrote; 0 once it let go. */
  heartbeatAt: number;
  /** The person held the save; it stays held after a relaunch. */
  isPausedByUser: boolean;
  /** The tab running the save, so two tabs never both resume it. */
  ownerId: string;
  version: 1;
};

export type SaveJobStorage = {
  getItem: (key: string) => string | null;
  removeItem: (key: string) => void;
  setItem: (key: string, value: string) => void;
};

const FAILURE_REASONS: readonly SaveFailureReason[] = [
  'connection',
  'not-found',
  'no-access',
  'session',
  'storage-full',
  'other',
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const readFile = (value: unknown): SaveJobFile | null => {
  if (
    !isRecord(value) ||
    typeof value['driveFileId'] !== 'string' ||
    typeof value['name'] !== 'string'
  ) {
    return null;
  }

  const sizeBytes = value['sizeBytes'];

  return {
    driveFileId: value['driveFileId'],
    name: value['name'],
    ...(typeof sizeBytes === 'number' ? { sizeBytes } : {}),
  };
};

const readFailure = (value: unknown): SaveFailure | null => {
  if (
    !isRecord(value) ||
    typeof value['driveFileId'] !== 'string' ||
    typeof value['name'] !== 'string' ||
    !FAILURE_REASONS.includes(value['reason'] as SaveFailureReason)
  ) {
    return null;
  }

  const message = value['message'];

  return {
    driveFileId: value['driveFileId'],
    name: value['name'],
    reason: value['reason'] as SaveFailureReason,
    ...(typeof message === 'string' ? { message } : {}),
  };
};

const onlyPresent = <Item>(items: (Item | null)[]): Item[] =>
  items.filter((item): item is Item => item !== null);

const readCarry = (value: unknown): SaveCarry => {
  const carry = isRecord(value) ? value : {};
  const number = (key: string) =>
    typeof carry[key] === 'number' ? carry[key] : 0;
  const list = (key: string) =>
    Array.isArray(carry[key]) ? (carry[key] as unknown[]) : [];

  return {
    failures: onlyPresent(list('failures').map(readFailure)),
    kept: number('kept'),
    keptBytes: number('keptBytes'),
    scoresSkippedFileIds: list('scoresSkippedFileIds').filter(
      (id): id is string => typeof id === 'string',
    ),
  };
};

/** The unfinished save, or null when there is none or it cannot be read. */
export const readSaveJob = (storage: SaveJobStorage): SaveJobRecord | null => {
  let parsed: unknown;

  try {
    parsed = JSON.parse(storage.getItem(SAVE_JOB_KEY) ?? 'null');
  } catch {
    return null;
  }

  if (!isRecord(parsed) || parsed['version'] !== 1) {
    return null;
  }

  const files = Array.isArray(parsed['files'])
    ? onlyPresent((parsed['files'] as unknown[]).map(readFile))
    : [];

  return {
    carried: readCarry(parsed['carried']),
    files,
    heartbeatAt:
      typeof parsed['heartbeatAt'] === 'number' ? parsed['heartbeatAt'] : 0,
    isPausedByUser: parsed['isPausedByUser'] === true,
    ownerId: typeof parsed['ownerId'] === 'string' ? parsed['ownerId'] : '',
    version: 1,
  };
};

export const writeSaveJob = (
  storage: SaveJobStorage,
  record: SaveJobRecord,
) => {
  try {
    storage.setItem(SAVE_JOB_KEY, JSON.stringify(record));
  } catch {
    // A full or blocked storage only costs the resume, never the save.
  }
};

export const clearSaveJob = (storage: SaveJobStorage) => {
  try {
    storage.removeItem(SAVE_JOB_KEY);
  } catch {
    // As above.
  }
};

/** True when no other open tab is running this save. */
export const isSaveJobFree = (
  record: SaveJobRecord,
  ownerId: string,
  nowMs: number,
) =>
  record.ownerId === ownerId ||
  record.heartbeatAt === 0 ||
  nowMs - record.heartbeatAt >= SAVE_JOB_STALE_MS;

/** The browser's storage, or null where there is none (native, tests). */
export const getBrowserSaveJobStorage = (): SaveJobStorage | null => {
  try {
    const storage = (globalThis as { localStorage?: SaveJobStorage })
      .localStorage;

    return storage ?? null;
  } catch {
    return null;
  }
};
