import type { PartialFile, PartialStore } from './partial-store-types';

const DATABASE_NAME = 'choirlms-offline-partials';
const DATABASE_VERSION = 1;
const FILE_STORE = 'files';
const PART_STORE = 'parts';

// The app's TypeScript config carries no DOM library, so the slice of the
// IndexedDB API used here is described structurally.
type IdbRequest<Result> = {
  error: unknown;
  onerror: (() => void) | null;
  onsuccess: (() => void) | null;
  result: Result;
};

type IdbObjectStore = {
  clear: () => unknown;
  delete: (key: string) => unknown;
  get: (key: string) => IdbRequest<unknown>;
  getAll: () => IdbRequest<unknown[]>;
  put: (value: unknown) => unknown;
};

type IdbTransaction = {
  error: unknown;
  objectStore: (name: string) => IdbObjectStore;
  oncomplete: (() => void) | null;
  onerror: (() => void) | null;
};

type IdbDatabase = {
  createObjectStore: (name: string, options: { keyPath: string }) => unknown;
  transaction: (
    stores: string | string[],
    mode?: 'readonly' | 'readwrite',
  ) => IdbTransaction;
};

type IdbOpenRequest = IdbRequest<IdbDatabase> & {
  onupgradeneeded: (() => void) | null;
};

/** One file's record; its bytes are in `parts`, one record a part. */
type FileRecord = {
  driveFileId: string;
  partCount: number;
  receivedBytes: number;
  version: string;
};

type PartRecord = { blob: Blob; key: string };

const partKey = (driveFileId: string, index: number) =>
  `${driveFileId}:${index}`;

const requestResult = <Result>(request: IdbRequest<Result>) =>
  new Promise<Result>((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error);
    };
  });

const transactionDone = (transaction: IdbTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onerror = () => {
      reject(transaction.error);
    };
  });

const openDatabase = () =>
  new Promise<IdbDatabase>((resolve, reject) => {
    const indexedDb = (
      globalThis as unknown as {
        indexedDB?: {
          open: (name: string, version: number) => IdbOpenRequest;
        };
      }
    ).indexedDB;

    if (!indexedDb) {
      reject(new Error('IndexedDB is not available.'));

      return;
    }

    const request = indexedDb.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      request.result.createObjectStore(FILE_STORE, { keyPath: 'driveFileId' });
      request.result.createObjectStore(PART_STORE, { keyPath: 'key' });
    };
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error);
    };
  });

/**
 * Part-way downloads in their own IndexedDB database. A part is written once
 * and never rewritten; the file's small record says how many parts and bytes
 * it has and for which Drive version.
 */
export const createIndexedDbPartialStore = (): PartialStore => {
  let databasePromise: Promise<IdbDatabase> | null = null;
  const getDatabase = () => {
    databasePromise ??= openDatabase();

    return databasePromise;
  };

  const deleteParts = (parts: IdbObjectStore, record: FileRecord) => {
    for (let index = 0; index < record.partCount; index += 1) {
      parts.delete(partKey(record.driveFileId, index));
    }
  };

  return {
    async append(driveFileId, version, part, receivedBytes) {
      const database = await getDatabase();
      const transaction = database.transaction(
        [FILE_STORE, PART_STORE],
        'readwrite',
      );
      const files = transaction.objectStore(FILE_STORE);
      const parts = transaction.objectStore(PART_STORE);
      const current = (await requestResult(files.get(driveFileId))) as
        | FileRecord
        | undefined;
      let partCount = 0;

      if (current && current.version === version) {
        partCount = current.partCount;
      } else if (current) {
        deleteParts(parts, current);
      }

      parts.put({ blob: part, key: partKey(driveFileId, partCount) });
      files.put({
        driveFileId,
        partCount: partCount + 1,
        receivedBytes,
        version,
      } satisfies FileRecord);
      await transactionDone(transaction);
    },
    async clear() {
      const database = await getDatabase();
      const transaction = database.transaction(
        [FILE_STORE, PART_STORE],
        'readwrite',
      );

      transaction.objectStore(FILE_STORE).clear();
      transaction.objectStore(PART_STORE).clear();
      await transactionDone(transaction);
    },
    async read(driveFileId): Promise<PartialFile | null> {
      const database = await getDatabase();
      const transaction = database.transaction(
        [FILE_STORE, PART_STORE],
        'readonly',
      );
      const record = (await requestResult(
        transaction.objectStore(FILE_STORE).get(driveFileId),
      )) as FileRecord | undefined;

      if (!record) {
        return null;
      }

      const parts = transaction.objectStore(PART_STORE);
      const blobs: Blob[] = [];

      for (let index = 0; index < record.partCount; index += 1) {
        const stored = (await requestResult(
          parts.get(partKey(driveFileId, index)),
        )) as PartRecord | undefined;

        // A missing part makes the rest useless: start the file again.
        if (!stored) {
          return null;
        }

        blobs.push(stored.blob);
      }

      return {
        driveFileId,
        parts: blobs,
        receivedBytes: record.receivedBytes,
        version: record.version,
      };
    },
    async remove(driveFileId) {
      const database = await getDatabase();
      const transaction = database.transaction(
        [FILE_STORE, PART_STORE],
        'readwrite',
      );
      const files = transaction.objectStore(FILE_STORE);
      const record = (await requestResult(files.get(driveFileId))) as
        | FileRecord
        | undefined;

      if (record) {
        deleteParts(transaction.objectStore(PART_STORE), record);
        files.delete(driveFileId);
      }

      await transactionDone(transaction);
    },
    async totalBytes() {
      const database = await getDatabase();
      const transaction = database.transaction(FILE_STORE, 'readonly');
      const records = (await requestResult(
        transaction.objectStore(FILE_STORE).getAll(),
      )) as FileRecord[];

      return records.reduce((sum, record) => sum + record.receivedBytes, 0);
    },
  };
};

export const partialStore: PartialStore = createIndexedDbPartialStore();
