import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSaveQueue } from './save-queue.js';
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

const withStatus = (status: number) =>
  Object.assign(new Error(`failed with ${status}`), { status });

const RETRY_DELAYS_MS = [10, 20];

const flush = async () => {
  for (let round = 0; round < 10; round += 1) {
    await Promise.resolve();
  }
};

/** A queue whose keeps wait until the test settles them. */
const setUp = (concurrency = 3) => {
  const gates: Gate[] = [];
  const waits: { delayMs: number; resolve: () => void }[] = [];
  const queue = createSaveQueue<SaveQueueFile>({
    clearTimer: () => undefined,
    concurrency,
    keepOne: (keptFile, options) =>
      new Promise((resolve, reject) => {
        gates.push({ file: keptFile, options, reject, resolve });
        options.signal.addEventListener('abort', () => {
          reject(Object.assign(new Error('Stopped'), { name: 'AbortError' }));
        });
      }),
    now: () => 0,
    retryDelaysMs: RETRY_DELAYS_MS,
    setTimer: () => 'timer',
    wait: (delayMs, signal) =>
      new Promise((resolve, reject) => {
        // A worker with nothing to do polls; let it, and hold only retries.
        if (!RETRY_DELAYS_MS.includes(delayMs)) {
          setTimeout(resolve, 0);

          return;
        }

        waits.push({ delayMs, resolve });
        signal.addEventListener('abort', () => {
          reject(new Error('aborted'));
        });
      }),
  });
  const gateFor = (driveFileId: string) => {
    const gate = [...gates]
      .reverse()
      .find((each) => each.file.driveFileId === driveFileId);

    assert.ok(gate, `no keep started for ${driveFileId}`);

    return gate;
  };

  return {
    gateFor,
    gates,
    queue,
    waits,
  };
};

describe('the offline save queue', () => {
  it('keeps three files at once and starts the next as one ends', async () => {
    const { gateFor, gates, queue } = setUp();
    const finished = queue.start(['a', 'b', 'c', 'd'].map((id) => file(id)));

    await flush();
    assert.deepEqual(
      gates.map(({ file: { driveFileId } }) => driveFileId),
      ['a', 'b', 'c'],
    );
    assert.equal(queue.getSnapshot().files.downloading, 3);

    gateFor('a').resolve('kept');
    await flush();
    assert.equal(gates.length, 4);

    ['b', 'c', 'd'].forEach((id) => {
      gateFor(id).resolve('kept');
    });

    const last = await finished;

    assert.equal(last.status, 'finished');
    assert.equal(last.files.kept, 4);
    assert.deepEqual(last.bytes, {
      done: 4000,
      total: 4000,
      unknownSizeFiles: 0,
    });
  });

  it('passes progress through to the snapshot', async () => {
    const { gateFor, queue } = setUp(1);

    void queue.start([file('a', 2000)]);
    await flush();
    gateFor('a').options.onProgress(500, 2000);

    // Progress waits for the publish timer; the next settled event shows it.
    assert.equal(queue.getSnapshot().bytes.done, 0);
    gateFor('a').resolve('kept');
    await flush();
    assert.equal(queue.getSnapshot().bytes.done, 2000);
  });

  it('carries on past a missing file and lists it', async () => {
    const { gateFor, queue } = setUp(1);
    const finished = queue.start([file('a'), file('b')]);

    await flush();
    gateFor('a').reject(withStatus(404));
    await flush();
    gateFor('b').resolve('kept');

    const last = await finished;

    assert.equal(last.files.kept, 1);
    assert.equal(last.failures[0]?.reason, 'not-found');
    assert.equal(last.status, 'finished');
  });

  it('tries a file again after a passing failure', async () => {
    const { gateFor, gates, queue, waits } = setUp(1);
    const finished = queue.start([file('a')]);

    await flush();
    gateFor('a').reject(withStatus(503));
    await flush();
    assert.equal(waits[0]?.delayMs, 10);
    waits.shift()?.resolve();
    await flush();
    assert.equal(gates.length, 2);
    gateFor('a').resolve('kept');

    assert.equal((await finished).files.kept, 1);
  });

  it('gives up on a file once the retries run out', async () => {
    const { gateFor, queue, waits } = setUp(1);
    const finished = queue.start([file('a')]);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      await flush();
      gateFor('a').reject(withStatus(503));
      await flush();
      waits.shift()?.resolve();
    }

    const last = await finished;

    assert.equal(last.files.failed, 1);
    assert.equal(last.failures[0]?.reason, 'connection');
  });

  it('stops everything when the Drive session ends', async () => {
    const { gateFor, queue } = setUp(2);
    const finished = queue.start([file('a'), file('b'), file('c')]);

    await flush();
    gateFor('a').reject(withStatus(401));

    const last = await finished;

    assert.equal(last.status, 'stopped');
    assert.equal(last.stopReason, 'session');
    assert.equal(last.files.kept, 0);
    assert.equal(last.files.failed, 0);
  });

  it('stops everything when the device is full', async () => {
    const { gateFor, queue } = setUp(1);
    const finished = queue.start([file('a'), file('b')]);

    await flush();
    gateFor('a').resolve('not-stored');

    const last = await finished;

    assert.equal(last.stopReason, 'storage-full');
    assert.equal(last.failures[0]?.reason, 'storage-full');
  });

  it('stops on request and keeps what was kept', async () => {
    const { gateFor, queue } = setUp(1);
    const finished = queue.start([file('a'), file('b'), file('c')]);

    await flush();
    gateFor('a').resolve('kept');
    await flush();
    queue.stop();

    const last = await finished;

    assert.equal(last.status, 'stopped');
    assert.equal(last.stopReason, 'user');
    assert.equal(last.files.kept, 1);
    assert.deepEqual(last.bytes, {
      done: 1000,
      total: 1000,
      unknownSizeFiles: 0,
    });
  });

  it('tells subscribers about each change', async () => {
    const { gateFor, queue } = setUp(1);
    let calls = 0;
    const unsubscribe = queue.subscribe(() => {
      calls += 1;
    });
    const finished = queue.start([file('a')]);

    await flush();
    gateFor('a').resolve('kept');
    await finished;
    unsubscribe();

    assert.ok(calls >= 3);
  });

  it('refuses to start twice', async () => {
    const { gateFor, queue } = setUp(1);
    const finished = queue.start([file('a')]);

    await assert.rejects(queue.start([file('b')]), /already started/);
    await flush();
    gateFor('a').resolve('kept');
    await finished;
  });
});
