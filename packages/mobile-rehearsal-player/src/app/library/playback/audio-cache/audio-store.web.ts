import type {
  AudioStore,
  AudioStoreEntry,
  AudioStoreRecord,
} from './audio-store-types';
import { persistentStorage } from '../../storage/persistent-storage-instance';
import {
  createIdbConnection,
  IDB_READ_TIMEOUT_MS,
  requestResult,
  transactionDone,
  type IdbDatabase,
  type IdbFactory,
} from '../../storage/indexed-db-kit';
import { planAudioStoreRepair } from './audio-store-repair';

const DATABASE_NAME = 'choirlms-audio-cache';
const DATABASE_VERSION = 1;
const BLOB_STORE = 'blobs';
const ENTRY_STORE = 'entries';
const KEY_PATH = 'driveFileId';

type StoredBlob = { blob: Blob; driveFileId: string };

const connection = createIdbConnection({
  factory: () =>
    (globalThis as unknown as { indexedDB?: IdbFactory }).indexedDB,
  name: DATABASE_NAME,
  upgrade: (database) => {
    database.createObjectStore(BLOB_STORE, { keyPath: KEY_PATH });
    database.createObjectStore(ENTRY_STORE, { keyPath: KEY_PATH });
  },
  version: DATABASE_VERSION,
});

/**
 * IndexedDB stores blobs natively and holds far more than `localStorage`.
 * Bytes and their small entries live in separate stores so the budget can be
 * checked and files listed without reading any audio.
 */
export const createIndexedDbAudioStore = (): AudioStore => {
  // Rewrites one small entry record, never the audio bytes.
  const updateEntry = (
    driveFileId: string,
    change: (entry: AudioStoreEntry) => AudioStoreEntry,
  ) =>
    connection.run('updating a stored file', async (database) => {
      const transaction = database.transaction(ENTRY_STORE, 'readwrite');
      const entries = transaction.objectStore(ENTRY_STORE);
      const entry = (await requestResult(entries.get(driveFileId))) as
        | AudioStoreEntry
        | undefined;

      if (entry) {
        entries.put(change(entry));
      }

      await transactionDone(transaction);
    });

  return {
    clear: () =>
      connection.run('clearing stored files', async (database: IdbDatabase) => {
        const transaction = database.transaction(
          [BLOB_STORE, ENTRY_STORE],
          'readwrite',
        );

        transaction.objectStore(BLOB_STORE).clear();
        transaction.objectStore(ENTRY_STORE).clear();
        await transactionDone(transaction);
      }),
    list: () =>
      connection.run(
        'listing stored files',
        async (database: IdbDatabase) => {
          return (await requestResult(
            database.transaction(ENTRY_STORE).objectStore(ENTRY_STORE).getAll(),
          )) as AudioStoreEntry[];
        },
        IDB_READ_TIMEOUT_MS,
      ),
    read: (driveFileId) =>
      connection.run(
        'reading a stored file',
        async (database: IdbDatabase) => {
          const transaction = database.transaction([ENTRY_STORE, BLOB_STORE]);
          const [entry, stored] = await Promise.all([
            requestResult(
              transaction.objectStore(ENTRY_STORE).get(driveFileId),
            ),
            requestResult(transaction.objectStore(BLOB_STORE).get(driveFileId)),
          ]);

          if (!entry || !stored) {
            return null;
          }

          return {
            blob: (stored as StoredBlob).blob,
            entry: entry as AudioStoreEntry,
          } satisfies AudioStoreRecord;
        },
        IDB_READ_TIMEOUT_MS,
      ),
    remove: (driveFileId) =>
      connection.run(
        'removing a stored file',
        async (database: IdbDatabase) => {
          const transaction = database.transaction(
            [BLOB_STORE, ENTRY_STORE],
            'readwrite',
          );

          transaction.objectStore(BLOB_STORE).delete(driveFileId);
          transaction.objectStore(ENTRY_STORE).delete(driveFileId);
          await transactionDone(transaction);
        },
      ),
    async setPinned(driveFileId, pinned) {
      if (pinned) {
        void persistentStorage.request();
      }

      await updateEntry(driveFileId, (entry) => ({ ...entry, pinned }));
    },
    async touch(driveFileId, touchedAt) {
      await updateEntry(driveFileId, (entry) => ({ ...entry, touchedAt }));
    },
    async write(entry, blob) {
      // Only a file the person chose to keep: the request can raise a prompt
      // (Firefox), which an automatic cache write must not cause.
      if (entry.pinned) {
        void persistentStorage.request();
      }

      await connection.run('storing a file', async (database) => {
        const transaction = database.transaction(
          [BLOB_STORE, ENTRY_STORE],
          'readwrite',
        );

        transaction
          .objectStore(BLOB_STORE)
          .put({ blob, driveFileId: entry.driveFileId } satisfies StoredBlob);
        transaction.objectStore(ENTRY_STORE).put(entry);
        await transactionDone(transaction);
      });
    },
    repair: () =>
      connection.run('checking stored files', async (database) => {
        const reading = database.transaction([ENTRY_STORE, BLOB_STORE]);
        // Keys only: checking which files have bytes reads no audio.
        const [entries, blobKeys] = await Promise.all([
          requestResult(reading.objectStore(ENTRY_STORE).getAll()),
          requestResult(reading.objectStore(BLOB_STORE).getAllKeys()),
        ]);
        const plan = planAudioStoreRepair(entries, blobKeys);

        if (plan.length > 0) {
          const writing = database.transaction(
            [BLOB_STORE, ENTRY_STORE],
            'readwrite',
          );

          for (const driveFileId of plan) {
            writing.objectStore(BLOB_STORE).delete(driveFileId);
            writing.objectStore(ENTRY_STORE).delete(driveFileId);
          }

          await transactionDone(writing);
        }

        return { removed: plan };
      }),
  };
};

export const audioStore = createIndexedDbAudioStore();
