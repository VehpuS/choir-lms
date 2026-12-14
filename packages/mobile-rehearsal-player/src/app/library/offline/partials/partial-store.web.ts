import {
  createIdbConnection,
  IDB_READ_TIMEOUT_MS,
  requestResult,
  transactionDone,
  type IdbDatabase,
  type IdbFactory,
  type IdbObjectStore,
} from '../../storage/indexed-db-kit';
import type { PartialFile, PartialStore } from './partial-store-types';
import { planPartialStoreRepair } from './partial-store-repair';

const DATABASE_NAME = 'choirlms-offline-partials';
const DATABASE_VERSION = 1;
const FILE_STORE = 'files';
const PART_STORE = 'parts';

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

const connection = createIdbConnection({
  factory: () =>
    (globalThis as unknown as { indexedDB?: IdbFactory }).indexedDB,
  name: DATABASE_NAME,
  upgrade: (database) => {
    database.createObjectStore(FILE_STORE, { keyPath: 'driveFileId' });
    database.createObjectStore(PART_STORE, { keyPath: 'key' });
  },
  version: DATABASE_VERSION,
});

/**
 * Part-way downloads in their own IndexedDB database. A part is written once
 * and never rewritten; the file's small record says how many parts and bytes
 * it has and for which Drive version.
 */
export const createIndexedDbPartialStore = (): PartialStore => {
  const deleteParts = (parts: IdbObjectStore, record: FileRecord) => {
    for (let index = 0; index < record.partCount; index += 1) {
      parts.delete(partKey(record.driveFileId, index));
    }
  };

  return {
    append: (driveFileId, version, part, receivedBytes) =>
      connection.run(
        'storing part of a file',
        async (database: IdbDatabase) => {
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
      ),
    clear: () =>
      connection.run(
        'clearing part-way files',
        async (database: IdbDatabase) => {
          const transaction = database.transaction(
            [FILE_STORE, PART_STORE],
            'readwrite',
          );

          transaction.objectStore(FILE_STORE).clear();
          transaction.objectStore(PART_STORE).clear();
          await transactionDone(transaction);
        },
      ),
    read: (driveFileId) =>
      connection.run<PartialFile | null>(
        'reading part of a file',
        async (database: IdbDatabase) => {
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
        IDB_READ_TIMEOUT_MS,
      ),
    remove: (driveFileId) =>
      connection.run(
        'removing part of a file',
        async (database: IdbDatabase) => {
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
      ),
    totalBytes: () =>
      connection.run(
        'measuring part-way files',
        async (database: IdbDatabase) => {
          const transaction = database.transaction(FILE_STORE, 'readonly');
          const records = (await requestResult(
            transaction.objectStore(FILE_STORE).getAll(),
          )) as FileRecord[];

          return records.reduce((sum, record) => sum + record.receivedBytes, 0);
        },
        IDB_READ_TIMEOUT_MS,
      ),
    repair: () =>
      connection.run('checking part-way files', async (database) => {
        const reading = database.transaction([FILE_STORE, PART_STORE]);
        const [files, partKeys] = await Promise.all([
          requestResult(reading.objectStore(FILE_STORE).getAll()),
          requestResult(reading.objectStore(PART_STORE).getAllKeys()),
        ]);
        const plan = planPartialStoreRepair(files, partKeys);

        if (plan.files.length > 0 || plan.parts.length > 0) {
          const writing = database.transaction(
            [FILE_STORE, PART_STORE],
            'readwrite',
          );

          plan.files.forEach((driveFileId) => {
            writing.objectStore(FILE_STORE).delete(driveFileId);
          });
          plan.parts.forEach((key) => {
            writing.objectStore(PART_STORE).delete(key);
          });
          await transactionDone(writing);
        }

        return { removed: plan.files };
      }),
  };
};

export const partialStore: PartialStore = createIndexedDbPartialStore();

// A save cut off part way can leave a file's record without all its parts,
// or parts without a record. They are checked once at launch.
void partialStore.repair?.().catch(() => undefined);
