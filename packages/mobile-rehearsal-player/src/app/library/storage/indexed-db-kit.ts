// The app's TypeScript config carries no DOM library, so the slice of the
// IndexedDB API the offline stores use is described structurally here.
export type IdbRequest<Result> = {
  error: unknown;
  onerror: (() => void) | null;
  onsuccess: (() => void) | null;
  result: Result;
};

export type IdbObjectStore = {
  clear: () => unknown;
  delete: (key: string) => unknown;
  get: (key: string) => IdbRequest<unknown>;
  getAll: () => IdbRequest<unknown[]>;
  getAllKeys: () => IdbRequest<unknown[]>;
  put: (value: unknown) => unknown;
};

export type IdbTransaction = {
  abort?: () => void;
  error: unknown;
  objectStore: (name: string) => IdbObjectStore;
  onabort: (() => void) | null;
  oncomplete: (() => void) | null;
  onerror: (() => void) | null;
};

export type IdbDatabase = {
  close?: () => void;
  createObjectStore: (name: string, options: { keyPath: string }) => unknown;
  onclose?: (() => void) | null;
  onversionchange?: (() => void) | null;
  transaction: (
    stores: string | string[],
    mode?: 'readonly' | 'readwrite',
  ) => IdbTransaction;
};

export type IdbOpenRequest = IdbRequest<IdbDatabase> & {
  onblocked?: (() => void) | null;
  onupgradeneeded: (() => void) | null;
};

export type IdbFactory = {
  open: (name: string, version: number) => IdbOpenRequest;
};

/** Long enough for a large blob write on a slow phone; a hang is far longer. */
export const IDB_OPERATION_TIMEOUT_MS = 30_000;
/** A read or a listing is quick; waiting longer only delays the fallback. */
export const IDB_READ_TIMEOUT_MS = 10_000;
/** Safari can leave an open unanswered at launch; it is asked again. */
export const IDB_OPEN_TIMEOUT_MS = 5_000;
const IDB_OPEN_ATTEMPTS = 3;

export class IdbTimeoutError extends Error {
  constructor(what: string) {
    super(`The device storage did not answer (${what}).`);
    this.name = 'IdbTimeoutError';
  }
}

type Timers = {
  clearTimeout: (handle: unknown) => void;
  setTimeout: (callback: () => void, delayMs: number) => unknown;
};

const defaultTimers: Timers = {
  clearTimeout: (handle) => {
    clearTimeout(handle as ReturnType<typeof setTimeout>);
  },
  setTimeout: (callback, delayMs) => setTimeout(callback, delayMs),
};

/** Settles like `promise`, or rejects with `IdbTimeoutError` after `ms`. */
export const withTimeout = <Result>(
  promise: Promise<Result>,
  ms: number,
  what: string,
  timers: Timers = defaultTimers,
): Promise<Result> =>
  new Promise<Result>((resolve, reject) => {
    const handle = timers.setTimeout(() => {
      reject(new IdbTimeoutError(what));
    }, ms);

    promise.then(
      (value) => {
        timers.clearTimeout(handle);
        resolve(value);
      },
      (error: unknown) => {
        timers.clearTimeout(handle);
        reject(error);
      },
    );
  });

export const requestResult = <Result>(request: IdbRequest<Result>) =>
  new Promise<Result>((resolve, reject) => {
    request.onsuccess = () => {
      resolve(request.result);
    };
    request.onerror = () => {
      reject(request.error);
    };
  });

const createAbortError = () => {
  const error = new Error('The device storage gave up on a change.');

  error.name = 'AbortError';

  return error;
};

/**
 * Settles when the transaction commits, fails or is aborted. An abort (a full
 * device, or Safari suspending the page) fires no error event, so without
 * `onabort` the promise, and every write queued after it, would wait forever.
 */
export const transactionDone = (transaction: IdbTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => {
      resolve();
    };
    transaction.onerror = () => {
      reject(transaction.error ?? createAbortError());
    };
    transaction.onabort = () => {
      reject(transaction.error ?? createAbortError());
    };
  });

/**
 * One database connection, opened on first use and opened again when the
 * browser closes it or an operation on it hangs. Every operation runs with a
 * time limit, so a connection Safari left unresponsive after the app was
 * suspended costs one failed operation, not a frozen app.
 */
export const createIdbConnection = (options: {
  factory: () => IdbFactory | undefined;
  name: string;
  timers?: Timers;
  upgrade: (database: IdbDatabase) => void;
  version: number;
}) => {
  const timers = options.timers ?? defaultTimers;
  let databasePromise: Promise<IdbDatabase> | null = null;

  const openOnce = () =>
    new Promise<IdbDatabase>((resolve, reject) => {
      const factory = options.factory();

      if (!factory) {
        reject(new Error('IndexedDB is not available.'));

        return;
      }

      const request = factory.open(options.name, options.version);

      request.onupgradeneeded = () => {
        options.upgrade(request.result);
      };
      request.onsuccess = () => {
        const database = request.result;

        // Another tab upgrading, or the browser closing the connection,
        // makes the next operation open a fresh one.
        database.onversionchange = () => {
          database.close?.();
          reset();
        };
        database.onclose = () => {
          reset();
        };
        resolve(database);
      };
      request.onerror = () => {
        reject(request.error);
      };
    });

  const open = async () => {
    let lastError: unknown = null;

    for (let attempt = 0; attempt < IDB_OPEN_ATTEMPTS; attempt += 1) {
      try {
        return await withTimeout(
          openOnce(),
          IDB_OPEN_TIMEOUT_MS,
          `opening ${options.name}`,
          timers,
        );
      } catch (error) {
        lastError = error;
      }
    }

    throw lastError;
  };

  const reset = () => {
    databasePromise = null;
  };

  const get = () => {
    const opening = (databasePromise ??= open());

    opening.catch(() => {
      if (databasePromise === opening) {
        reset();
      }
    });

    return opening;
  };

  return {
    /**
     * Runs one operation on the database with a time limit. A connection
     * that is closing is opened again and the operation tried once more; a
     * hang drops the connection so the next operation starts fresh.
     */
    async run<Result>(
      what: string,
      operation: (database: IdbDatabase) => Promise<Result>,
      timeoutMs: number = IDB_OPERATION_TIMEOUT_MS,
    ): Promise<Result> {
      for (let attempt = 0; ; attempt += 1) {
        try {
          const database = await get();

          return await withTimeout(
            operation(database),
            timeoutMs,
            what,
            timers,
          );
        } catch (error) {
          const isClosing =
            error instanceof Error && error.name === 'InvalidStateError';

          if (isClosing || error instanceof IdbTimeoutError) {
            reset();
          }

          if (!isClosing || attempt > 0) {
            throw error;
          }
        }
      }
    },
    reset,
  };
};
