import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSaveQueue } from './save-queue.js';
import type { KeepOneOptions, SaveQueueFile } from './save-queue-types.js';

type Gate = {
  file: SaveQueueFile;
  options: KeepOneOptions;
  resolve: (result: 'kept') => void;
};

const file = (driveFileId: string, sizeBytes = 1000): SaveQueueFile => ({
  driveFileId,
  name: `${driveFileId}.mp3`,
  sizeBytes,
});

const flush = async () => {
  for (let round = 0; round < 20; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

const setUp = (concurrency = 1) => {
  const gates: Gate[] = [];
  const queue = createSaveQueue<SaveQueueFile>({
    clearTimer: () => undefined,
    concurrency,
    keepOne: (keptFile, options) =>
      new Promise((resolve, reject) => {
        gates.push({ file: keptFile, options, resolve });
        options.signal.addEventListener('abort', () => {
          reject(Object.assign(new Error('Stopped'), { name: 'AbortError' }));
        });
      }),
    now: () => 0,
    retryDelaysMs: [],
    setTimer: () => 'timer',
    wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
  });
  const last = (driveFileId: string) => {
    const gate = [...gates]
      .reverse()
      .find((each) => each.file.driveFileId === driveFileId);

    assert.ok(gate, `no keep started for ${driveFileId}`);

    return gate;
  };

  return { gates, last, queue };
};

describe('holding a save', () => {
  it('stops the downloads on Pause and starts them again on Resume', async () => {
    const { gates, last, queue } = setUp(2);
    const finished = queue.start([file('a'), file('b'), file('c')]);

    await flush();
    assert.equal(gates.length, 2);
    assert.equal(queue.pauseByUser(), true);
    await flush();

    assert.equal(last('a').options.signal.aborted, true);
    assert.equal(queue.getSnapshot().status, 'paused');
    assert.equal(queue.getSnapshot().pauseReason, 'user');
    assert.equal(queue.getSnapshot().files.downloading, 0);
    assert.equal(queue.getSnapshot().files.failed, 0);
    assert.equal(gates.length, 2);
    assert.deepEqual(
      queue.readJob().files.map(({ driveFileId }) => driveFileId),
      ['a', 'b', 'c'],
    );
    assert.equal(queue.readJob().isPausedByUser, true);

    assert.equal(queue.resumeByUser(), true);
    await flush();
    assert.equal(queue.getSnapshot().status, 'running');
    last('a').resolve('kept');
    last('b').resolve('kept');
    await flush();
    last('c').resolve('kept');

    const end = await finished;

    assert.equal(end.files.kept, 3);
    assert.equal(end.files.total, 3);
  });

  it('can be stopped while held', async () => {
    const { queue } = setUp();
    const finished = queue.start([file('a'), file('b')]);

    await flush();
    queue.pauseByUser();
    await flush();
    queue.stop();

    const end = await finished;

    assert.equal(end.status, 'stopped');
    assert.equal(end.files.kept, 0);
  });

  it('starts held, and carries what an earlier run did', async () => {
    const { gates, last, queue } = setUp();
    const finished = queue.start([file('c')], {
      carried: {
        failures: [{ driveFileId: 'b', name: 'b.mp3', reason: 'not-found' }],
        kept: 1,
        keptBytes: 1000,
        scoresSkippedFileIds: [],
      },
      startPaused: true,
    });

    await flush();
    assert.equal(gates.length, 0);
    assert.equal(queue.getSnapshot().pauseReason, 'user');
    assert.deepEqual(queue.getSnapshot().files, {
      downloading: 0,
      failed: 1,
      kept: 1,
      scoresSkipped: 0,
      total: 3,
    });
    assert.deepEqual(queue.getSnapshot().bytes, {
      done: 1000,
      total: 2000,
      unknownSizeFiles: 0,
    });

    queue.resumeByUser();
    await flush();
    last('c').resolve('kept');

    const end = await finished;

    assert.equal(end.files.kept, 2);
    assert.equal(end.bytes.done, 2000);
    assert.deepEqual(queue.readJob().carried?.kept, 2);
  });
});
