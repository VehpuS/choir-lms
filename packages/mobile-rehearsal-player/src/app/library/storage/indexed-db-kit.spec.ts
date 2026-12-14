import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createIdbConnection,
  IdbTimeoutError,
  transactionDone,
  withTimeout,
  type IdbDatabase,
  type IdbFactory,
  type IdbOpenRequest,
  type IdbTransaction,
} from './indexed-db-kit.js';

const flush = async () => {
  for (let round = 0; round < 10; round += 1) {
    await Promise.resolve();
  }
};

const createTimers = () => {
  const pending = new Map<number, () => void>();
  let next = 0;

  return {
    clearTimeout: (handle: unknown) => {
      pending.delete(handle as number);
    },
    fireAll: () => {
      const callbacks = [...pending.values()];

      pending.clear();
      callbacks.forEach((callback) => {
        callback();
      });
    },
    setTimeout: (callback: () => void) => {
      next += 1;
      pending.set(next, callback);

      return next;
    },
  };
};

const createTransaction = (): IdbTransaction => ({
  error: null,
  objectStore: () => {
    throw new Error('not used');
  },
  onabort: null,
  oncomplete: null,
  onerror: null,
});

/** An `indexedDB` whose opens the test answers (or leaves unanswered). */
const createFactory = () => {
  const requests: IdbOpenRequest[] = [];
  const databases: IdbDatabase[] = [];
  const factory: IdbFactory = {
    open: () => {
      const request = {
        error: null,
        onblocked: null,
        onerror: null,
        onsuccess: null,
        onupgradeneeded: null,
        result: null as unknown as IdbDatabase,
      } as IdbOpenRequest;

      requests.push(request);

      return request;
    },
  };
  const answer = (index: number) => {
    const database: IdbDatabase = {
      close: () => undefined,
      createObjectStore: () => undefined,
      transaction: () => createTransaction(),
    };
    const request = requests[index];

    assert.ok(request, `no open ${index}`);
    request.result = database;
    databases.push(database);
    request.onsuccess?.();

    return database;
  };

  return { answer, databases, factory, requests };
};

describe('an IndexedDB transaction', () => {
  it('settles when the browser aborts it, so nothing queued after it waits forever', async () => {
    const transaction = createTransaction();
    const done = transactionDone(transaction);

    transaction.onabort?.();

    await assert.rejects(done, { name: 'AbortError' });
  });

  it('passes the abort reason on when there is one', async () => {
    const transaction = createTransaction();
    const done = transactionDone(transaction);
    const reason = Object.assign(new Error('full'), {
      name: 'QuotaExceededError',
    });

    transaction.error = reason;
    transaction.onabort?.();

    await assert.rejects(done, (error) => error === reason);
  });
});

describe('a time limit on device storage', () => {
  it('rejects when the storage does not answer', async () => {
    const timers = createTimers();
    const limited = withTimeout(
      new Promise(() => undefined),
      1000,
      'reading',
      timers,
    );

    timers.fireAll();

    await assert.rejects(limited, IdbTimeoutError);
  });
});

describe('an IndexedDB connection', () => {
  it('asks again when an open goes unanswered', async () => {
    const timers = createTimers();
    const { answer, factory, requests } = createFactory();
    const connection = createIdbConnection({
      factory: () => factory,
      name: 'test',
      timers,
      upgrade: () => undefined,
      version: 1,
    });
    const result = connection.run('listing', async () => 'listed');

    await flush();
    timers.fireAll();
    await flush();
    assert.equal(requests.length, 2);
    answer(1);

    assert.equal(await result, 'listed');
  });

  it('opens a fresh connection after an operation hangs', async () => {
    const timers = createTimers();
    const { answer, factory, requests } = createFactory();
    const connection = createIdbConnection({
      factory: () => factory,
      name: 'test',
      timers,
      upgrade: () => undefined,
      version: 1,
    });
    const hung = connection.run('writing', () => new Promise(() => undefined));

    await flush();
    answer(0);
    await flush();
    timers.fireAll();
    await assert.rejects(hung, IdbTimeoutError);

    const next = connection.run('listing', async () => 'listed');

    await flush();
    assert.equal(requests.length, 2);
    answer(1);
    assert.equal(await next, 'listed');
  });

  it('opens again and retries once when the browser closed the connection', async () => {
    const timers = createTimers();
    const { answer, factory, requests } = createFactory();
    const connection = createIdbConnection({
      factory: () => factory,
      name: 'test',
      timers,
      upgrade: () => undefined,
      version: 1,
    });
    let calls = 0;
    const result = connection.run('listing', async (database) => {
      calls += 1;

      if (calls === 1) {
        throw Object.assign(new Error('closing'), {
          name: 'InvalidStateError',
        });
      }

      return database;
    });

    await flush();
    const first = answer(0);
    await flush();
    const second = answer(1);

    assert.equal(await result, second);
    assert.notEqual(first, second);
    assert.equal(requests.length, 2);
  });

  it('drops the connection when another tab upgrades the database', async () => {
    const timers = createTimers();
    const { answer, factory, requests } = createFactory();
    const connection = createIdbConnection({
      factory: () => factory,
      name: 'test',
      timers,
      upgrade: () => undefined,
      version: 1,
    });
    const first = connection.run('listing', async () => 'one');

    await flush();
    const database = answer(0);

    assert.equal(await first, 'one');
    database.onversionchange?.();

    const second = connection.run('listing', async () => 'two');

    await flush();
    assert.equal(requests.length, 2);
    answer(1);
    assert.equal(await second, 'two');
  });

  it('fails plainly where there is no IndexedDB', async () => {
    const connection = createIdbConnection({
      factory: () => undefined,
      name: 'test',
      timers: createTimers(),
      upgrade: () => undefined,
      version: 1,
    });

    await assert.rejects(
      connection.run('listing', async () => 'x'),
      {
        message: 'IndexedDB is not available.',
      },
    );
  });
});
