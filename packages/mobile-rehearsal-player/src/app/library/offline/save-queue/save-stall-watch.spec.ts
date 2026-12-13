import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSaveQueue } from './save-queue.js';
import type { SaveQueueFile } from './save-queue-types.js';
import { SaveStallError, watchForStall } from './save-stall-watch.js';

const flush = async () => {
  for (let round = 0; round < 10; round += 1) {
    await Promise.resolve();
  }
};

/** Timers the test fires by hand. */
const createTimers = () => {
  const pending = new Map<number, { callback: () => void; delayMs: number }>();
  let next = 0;

  return {
    clearTimer: (handle: unknown) => {
      pending.delete(handle as number);
    },
    fire: (delayMs: number) => {
      for (const [handle, timer] of [...pending]) {
        if (timer.delayMs === delayMs) {
          pending.delete(handle);
          timer.callback();
        }
      }
    },
    pendingDelays: () => [...pending.values()].map(({ delayMs }) => delayMs),
    setTimer: (callback: () => void, delayMs: number) => {
      next += 1;
      pending.set(next, { callback, delayMs });

      return next;
    },
  };
};

describe('watching a file for a stall', () => {
  it('gives up on work that shows no activity and lets the caller cancel it', async () => {
    const timers = createTimers();
    let isCancelled = false;
    const watched = watchForStall(() => new Promise<string>(() => undefined), {
      ...timers,
      onStall: () => {
        isCancelled = true;
      },
      stallMs: 100,
    });

    timers.fire(100);

    await assert.rejects(watched, SaveStallError);
    assert.equal(isCancelled, true);
  });

  it('waits again after each sign of activity', async () => {
    const timers = createTimers();
    let report: () => void = () => undefined;
    let finish: (value: string) => void = () => undefined;
    const watched = watchForStall(
      (onActivity) =>
        new Promise<string>((resolve) => {
          report = onActivity;
          finish = resolve;
        }),
      { ...timers, onStall: () => undefined, stallMs: 100 },
    );

    report();
    report();
    // Only the latest wait is armed: activity replaced the earlier ones.
    assert.deepEqual(timers.pendingDelays(), [100]);
    finish('kept');

    assert.equal(await watched, 'kept');
    assert.deepEqual(timers.pendingDelays(), []);
  });

  it('passes a failure through untouched', async () => {
    const timers = createTimers();
    const failure = new Error('failed with 404');

    await assert.rejects(
      watchForStall(() => Promise.reject(failure), {
        ...timers,
        onStall: () => undefined,
      }),
      (error) => error === failure,
    );
  });
});

describe('the offline save queue with a stalled file', () => {
  it('tries a file again when it stops moving, instead of sitting at 0 of N', async () => {
    const timers = createTimers();
    const waits: { delayMs: number; resolve: () => void }[] = [];
    const settlers: ((result: 'kept') => void)[] = [];
    let keeps = 0;
    const queue = createSaveQueue<SaveQueueFile>({
      clearTimer: timers.clearTimer,
      concurrency: 1,
      // The first keep hangs and ignores its cancel, like a storage change
      // the browser abandoned; the retry finishes.
      keepOne: () => {
        keeps += 1;

        return new Promise((resolve) => {
          if (keeps > 1) {
            settlers.push(resolve);
          }
        });
      },
      now: () => 0,
      retryDelaysMs: [10],
      setTimer: timers.setTimer,
      stallMs: 500,
      wait: (delayMs) =>
        new Promise((resolve) => {
          if (delayMs !== 10) {
            setTimeout(resolve, 0);

            return;
          }

          waits.push({ delayMs, resolve });
        }),
    });
    const finished = queue.start([
      { driveFileId: 'a', name: 'a.mp3', sizeBytes: 1000 },
    ]);

    await flush();
    assert.equal(keeps, 1);
    timers.fire(500);
    await flush();

    assert.equal(waits[0]?.delayMs, 10);
    waits[0]?.resolve();
    await new Promise((resolve) => setTimeout(resolve, 5));
    await flush();
    assert.equal(keeps, 2);
    settlers[0]?.('kept');

    const last = await finished;

    assert.equal(last.files.kept, 1);
    assert.equal(last.failures.length, 0);
  });
});
