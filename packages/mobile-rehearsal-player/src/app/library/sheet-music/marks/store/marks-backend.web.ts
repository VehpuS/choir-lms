import type { MarksBackend, StoredFileMarks } from './marks-backend-types';

const DATABASE_NAME = 'choirlms-sheet-music-marks';
const DATABASE_VERSION = 1;
const MARK_STORE = 'file-marks';

// The app's TypeScript config carries no DOM library, so the slice of the
// IndexedDB API used here is described structurally (as the other stores do).
type IdbRequest<Result> = {
  error: unknown;
  onerror: (() => void) | null;
  onsuccess: (() => void) | null;
  result: Result;
};
type IdbObjectStore = {
  clear(): unknown;
  delete(key: string): unknown;
  get(key: string): IdbRequest<unknown>;
  getAll(): IdbRequest<unknown[]>;
  put(value: unknown): unknown;
};
type IdbTransaction = {
  error: unknown;
  objectStore(name: string): IdbObjectStore;
  onabort: (() => void) | null;
  oncomplete: (() => void) | null;
  onerror: (() => void) | null;
};
type IdbDatabase = {
  createObjectStore(name: string, options: { keyPath: string }): unknown;
  transaction(store: string, mode?: 'readonly' | 'readwrite'): IdbTransaction;
};
type IdbOpenRequest = IdbRequest<IdbDatabase> & {
  onupgradeneeded: (() => void) | null;
};
type BrowserIdb = {
  indexedDB?: { open(name: string, version: number): IdbOpenRequest };
};

const requestResult = <Result>(request: IdbRequest<Result>) =>
  new Promise<Result>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/** Resolves when the transaction commits; rejects if it errors or aborts. */
const committed = (transaction: IdbTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });

const openDatabase = () =>
  new Promise<IdbDatabase>((resolve, reject) => {
    const database = (globalThis as unknown as BrowserIdb).indexedDB;

    if (!database) {
      reject(new Error('This browser has no IndexedDB'));
      return;
    }

    const request = database.open(DATABASE_NAME, DATABASE_VERSION);

    request.onupgradeneeded = () => {
      request.result.createObjectStore(MARK_STORE, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

/**
 * Marks in their own IndexedDB database. The library's storage holds about
 * five megabytes in all, and freehand strokes could fill it and stop every
 * other save (sheet-music-marks design 9).
 */
export const createMarksBackend = (): MarksBackend | null => {
  let database: Promise<IdbDatabase> | null = null;
  const open = () => {
    database ??= openDatabase().catch((error: unknown) => {
      // The next call tries again, in case the browser was only busy.
      database = null;
      throw error;
    });

    return database;
  };
  const change = async (run: (store: IdbObjectStore) => void) => {
    const transaction = (await open()).transaction(MARK_STORE, 'readwrite');

    run(transaction.objectStore(MARK_STORE));
    await committed(transaction);
  };

  return {
    get: async (key) =>
      requestResult(
        (await open()).transaction(MARK_STORE).objectStore(MARK_STORE).get(key),
      ),
    list: async () =>
      requestResult(
        (await open()).transaction(MARK_STORE).objectStore(MARK_STORE).getAll(),
      ),
    remove: (key) => change((store) => void store.delete(key)),
    write: (records: readonly StoredFileMarks[], { clearFirst } = {}) =>
      change((store) => {
        if (clearFirst) {
          store.clear();
        }

        records.forEach((record) => store.put(record));
      }),
  };
};
