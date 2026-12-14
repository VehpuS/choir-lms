import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSaveJobKeeper } from './save-job-keeper.js';
import { readSaveJob } from './save-job-record.js';
import { createSaveQueue } from './save-queue.js';
import type { SaveQueueFile } from './save-queue-types.js';

const flush = async () => {
  for (let round = 0; round < 20; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
};

const setUp = () => {
  const items = new Map<string, string>();
  const storage = {
    getItem: (key: string) => items.get(key) ?? null,
    removeItem: (key: string) => {
      items.delete(key);
    },
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
  const ticks: (() => void)[] = [];
  let nowMs = 1000;
  const keeper = createSaveJobKeeper({
    clearInterval: () => undefined,
    now: () => nowMs,
    ownerId: 'tab-1',
    setInterval: (callback) => {
      ticks.push(callback);

      return ticks.length;
    },
    storage,
  });
  const releases = new Map<string, () => void>();
  const queue = createSaveQueue<SaveQueueFile>({
    clearTimer: () => undefined,
    concurrency: 1,
    keepOne: (file) =>
      new Promise((resolve) => {
        releases.set(file.driveFileId, () => {
          resolve('kept');
        });
      }),
    now: () => nowMs,
    setTimer: () => 'timer',
    wait: () => new Promise((resolve) => setTimeout(resolve, 0)),
  });
  const tick = (advanceMs: number) => {
    nowMs += advanceMs;
    ticks.forEach((callback) => {
      callback();
    });
  };

  return { keeper, queue, releases, storage, tick };
};

const file = (driveFileId: string): SaveQueueFile => ({
  driveFileId,
  name: `${driveFileId}.mp3`,
  sizeBytes: 100,
});

describe('writing down the running save', () => {
  it('writes the files left as they finish, and clears at the end', async () => {
    const { keeper, queue, releases, storage, tick } = setUp();
    const finished = queue.start([file('a'), file('b')]);

    keeper.follow(queue);
    assert.deepEqual(
      readSaveJob(storage)?.files.map(({ driveFileId }) => driveFileId),
      ['a', 'b'],
    );

    await flush();
    releases.get('a')?.();
    await flush();
    tick(2_000);

    const record = readSaveJob(storage);

    assert.deepEqual(
      record?.files.map(({ driveFileId }) => driveFileId),
      ['b'],
    );
    assert.equal(record?.carried.kept, 1);
    assert.equal(record?.carried.keptBytes, 100);
    assert.equal(record?.ownerId, 'tab-1');
    assert.equal(record?.heartbeatAt, 3000);

    releases.get('b')?.();
    await finished;
    keeper.end(queue);
    assert.equal(readSaveJob(storage), null);
  });

  it('writes a hold at once, and lets the save go when the page closes', async () => {
    const { keeper, queue, storage } = setUp();

    void queue.start([file('a')]);
    keeper.follow(queue);
    await flush();
    queue.pauseByUser();
    await flush();
    assert.equal(readSaveJob(storage)?.isPausedByUser, true);

    keeper.release();
    assert.equal(readSaveJob(storage)?.heartbeatAt, 0);
    queue.stop();
  });
});
