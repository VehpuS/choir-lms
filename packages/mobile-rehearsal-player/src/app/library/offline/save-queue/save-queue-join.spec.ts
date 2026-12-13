import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSaveQueue } from './save-queue.js';
import type { SaveQueueDependencies } from './save-queue.js';
import type { KeepOneOptions, SaveQueueFile } from './save-queue-types.js';

type Gate = {
  file: SaveQueueFile;
  options: KeepOneOptions;
  reject: (error: unknown) => void;
  resolve: (result: 'kept' | 'kept-partial' | 'not-stored') => void;
};

const file = (driveFileId: string, sizeBytes = 1000): SaveQueueFile => ({
  driveFileId,
  name: `${driveFileId}.mp3`,
  sizeBytes,
});

const abortError = () =>
  Object.assign(new Error('Stopped'), { name: 'AbortError' });

const flush = async () => {
  for (let round = 0; round < 20; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

const controlled = () => {
  let release = () => undefined as void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });

  return { promise, release: () => release() };
};

/** A queue whose keeps wait until the test settles them. */
const setUp = (
  extra: Partial<SaveQueueDependencies<SaveQueueFile>> = {},
  concurrency = 1,
) => {
  const gates: Gate[] = [];
  const waiting: string[] = [];
  const queue = createSaveQueue<SaveQueueFile>({
    clearTimer: () => undefined,
    concurrency,
    keepOne: (keptFile, options) =>
      new Promise((resolve, reject) => {
        gates.push({ file: keptFile, options, reject, resolve });
        options.signal.addEventListener('abort', () => {
          reject(abortError());
        });
      }),
    now: () => 0,
    onFileWaiting: (waitingFile, isWaiting) => {
      waiting.push(`${isWaiting ? '+' : '-'}${waitingFile.driveFileId}`);
    },
    retryDelaysMs: [],
    setTimer: () => 'timer',
    wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
    ...extra,
  });
  const gateFor = (driveFileId: string) => {
    const gate = [...gates]
      .reverse()
      .find((each) => each.file.driveFileId === driveFileId);

    assert.ok(gate, `no keep started for ${driveFileId}`);

    return gate;
  };

  return { gateFor, gates, queue, waiting };
};

describe('files joining and leaving a running save', () => {
  it('adds new files to the end and skips files already in the save', async () => {
    const { gateFor, queue } = setUp();
    const finished = queue.start([file('a'), file('a'), file('b')]);

    await flush();
    assert.equal(queue.getSnapshot().files.total, 2);
    assert.deepEqual(
      queue.add([file('b'), file('c')])?.map(({ driveFileId }) => driveFileId),
      ['c'],
    );
    assert.equal(queue.getSnapshot().files.total, 3);
    assert.equal(queue.has('c'), true);

    gateFor('a').resolve('kept');
    await flush();
    gateFor('b').resolve('kept');
    await flush();
    gateFor('c').resolve('kept');

    const last = await finished;

    assert.equal(last.files.kept, 3);
    assert.equal(last.bytes.total, 3000);
    assert.equal(queue.has('c'), false);
    assert.equal(queue.add([file('d')]), null);
  });

  it('takes a waiting file out without counting it', async () => {
    const { gateFor, queue, waiting } = setUp();
    const finished = queue.start([file('a'), file('b')]);

    await flush();
    assert.equal(queue.cancelFile('b'), true);
    assert.equal(queue.getSnapshot().files.total, 1);
    gateFor('a').resolve('kept');

    const last = await finished;

    assert.equal(last.status, 'finished');
    assert.deepEqual(last.files, {
      downloading: 0,
      failed: 0,
      kept: 1,
      scoresSkipped: 0,
      total: 1,
    });
    assert.deepEqual(waiting, ['+a', '+b', '-b', '-a']);
  });

  it('stops a downloading file and carries on with the rest', async () => {
    const { gateFor, queue } = setUp();
    const finished = queue.start([file('a'), file('b')]);

    await flush();
    assert.equal(queue.cancelFile('a'), true);
    await flush();
    gateFor('b').resolve('kept');

    const last = await finished;

    assert.equal(last.status, 'finished');
    assert.equal(last.files.total, 1);
    assert.equal(last.files.kept, 1);
    assert.equal(last.bytes.total, 1000);
    assert.equal(queue.cancelFile('zzz'), false);
  });
});

describe('a save that pauses', () => {
  it('waits for the connection, then tries the same file again', async () => {
    let isOnline = true;
    const online = controlled();
    const { gateFor, gates, queue } = setUp({
      isOnline: () => isOnline,
      waitForOnline: () => online.promise,
    });
    const finished = queue.start([file('a'), file('b')]);

    await flush();
    isOnline = false;
    gateFor('a').reject(new TypeError('Failed to fetch'));
    await flush();

    assert.equal(queue.getSnapshot().status, 'paused');
    assert.equal(queue.getSnapshot().pauseReason, 'offline');
    assert.equal(queue.getSnapshot().files.failed, 0);
    assert.equal(gates.length, 1);

    isOnline = true;
    online.release();
    await flush();
    assert.equal(queue.getSnapshot().status, 'running');
    assert.equal(gates.length, 2);
    gateFor('a').resolve('kept');
    await flush();
    gateFor('b').resolve('kept');

    const last = await finished;

    assert.equal(last.files.kept, 2);
  });

  it('waits too when a file fails some other way while offline', async () => {
    let isOnline = true;
    const online = controlled();
    const { gateFor, queue } = setUp({
      isOnline: () => isOnline,
      waitForOnline: () => online.promise,
    });
    const finished = queue.start([file('a')]);

    await flush();
    isOnline = false;
    gateFor('a').reject(new Error('Download failed (503).'));
    await flush();

    assert.equal(queue.getSnapshot().status, 'paused');
    assert.equal(queue.getSnapshot().files.failed, 0);

    isOnline = true;
    online.release();
    await flush();
    gateFor('a').resolve('kept');

    const last = await finished;

    assert.equal(last.files.kept, 1);
  });

  it('fails a file as before when the browser still says it is online', async () => {
    const { gateFor, queue } = setUp({
      isOnline: () => true,
      waitForOnline: () => new Promise(() => undefined),
    });
    const finished = queue.start([file('a')]);

    await flush();
    gateFor('a').reject(new TypeError('Failed to fetch'));

    const last = await finished;

    assert.equal(last.files.failed, 1);
    assert.equal(last.failures[0].reason, 'connection');
  });

  it('waits for a new Drive session instead of stopping', async () => {
    const session = controlled();
    const { gateFor, queue } = setUp({
      waitForSession: () => session.promise,
    });
    const finished = queue.start([file('a')]);

    await flush();
    gateFor('a').reject(Object.assign(new Error('401'), { status: 401 }));
    await flush();
    assert.equal(queue.getSnapshot().pauseReason, 'session');
    assert.equal(queue.getSnapshot().status, 'paused');

    session.release();
    await flush();
    gateFor('a').resolve('kept');

    const last = await finished;

    assert.equal(last.status, 'finished');
    assert.equal(last.files.kept, 1);
    assert.equal(last.stopReason, undefined);
  });

  it('can be stopped while paused', async () => {
    const { gateFor, queue } = setUp({
      waitForSession: (signal) =>
        new Promise((_, reject) => {
          signal.addEventListener('abort', () => {
            reject(abortError());
          });
        }),
    });
    const finished = queue.start([file('a'), file('b')]);

    await flush();
    gateFor('a').reject(Object.assign(new Error('401'), { status: 401 }));
    await flush();
    queue.stop();

    const last = await finished;

    assert.equal(last.status, 'stopped');
    assert.equal(last.stopReason, 'user');
    assert.equal(last.files.kept, 0);
  });
});
