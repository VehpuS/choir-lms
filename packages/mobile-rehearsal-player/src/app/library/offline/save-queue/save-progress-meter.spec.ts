import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSaveProgressMeter } from './save-progress-meter.js';

const MB = 1024 * 1024;

describe('the save progress meter', () => {
  it('gives no estimate in the first seconds', () => {
    const meter = createSaveProgressMeter(0);

    assert.deepEqual(
      meter.read({
        canEstimate: true,
        doneBytes: 4 * MB,
        nowMs: 2_000,
        remainingBytes: 40 * MB,
      }),
      { bytesPerSecond: undefined },
    );
  });

  it('gives no estimate before a megabyte has arrived', () => {
    const meter = createSaveProgressMeter(0);

    assert.equal(
      meter.read({
        canEstimate: true,
        doneBytes: MB / 2,
        nowMs: 6_000,
        remainingBytes: 40 * MB,
      }).secondsLeft,
      undefined,
    );
  });

  it('estimates the time left from the rate', () => {
    const meter = createSaveProgressMeter(0);
    const reading = meter.read({
      canEstimate: true,
      doneBytes: 10 * MB,
      nowMs: 5_000,
      remainingBytes: 20 * MB,
    });

    assert.equal(reading.bytesPerSecond, 2 * MB);
    assert.equal(reading.secondsLeft, 10);
  });

  it('shows the rate but no time when the size is too uncertain', () => {
    const meter = createSaveProgressMeter(0);
    const reading = meter.read({
      canEstimate: false,
      doneBytes: 10 * MB,
      nowMs: 5_000,
      remainingBytes: 20 * MB,
    });

    assert.equal(reading.bytesPerSecond, 2 * MB);
    assert.equal(reading.secondsLeft, undefined);
  });

  it('moves an estimate by at most a third per update', () => {
    const meter = createSaveProgressMeter(0);

    meter.read({
      canEstimate: true,
      doneBytes: 10 * MB,
      nowMs: 5_000,
      remainingBytes: 20 * MB,
    });

    // The rate drops to a crawl: the raw estimate jumps far, the shown one
    // grows by a third.
    const slower = meter.read({
      canEstimate: true,
      doneBytes: 10.1 * MB,
      nowMs: 9_000,
      remainingBytes: 19.9 * MB,
    });

    assert.ok(slower.secondsLeft !== undefined);
    assert.ok(Math.abs(slower.secondsLeft - 10 * (4 / 3)) < 1e-9);
  });

  it('measures the rate over the last ten seconds only', () => {
    const meter = createSaveProgressMeter(0);

    meter.read({
      canEstimate: true,
      doneBytes: 100 * MB,
      nowMs: 5_000,
      remainingBytes: 100 * MB,
    });

    // Twenty seconds later only 1 MB/s arrives; the early burst is forgotten.
    meter.read({
      canEstimate: true,
      doneBytes: 110 * MB,
      nowMs: 15_000,
      remainingBytes: 90 * MB,
    });
    const reading = meter.read({
      canEstimate: true,
      doneBytes: 120 * MB,
      nowMs: 25_000,
      remainingBytes: 80 * MB,
    });

    assert.equal(reading.bytesPerSecond, MB);
  });

  it('starts measuring again after a reset', () => {
    const meter = createSaveProgressMeter(0);

    meter.read({
      canEstimate: true,
      doneBytes: 10 * MB,
      nowMs: 5_000,
      remainingBytes: 20 * MB,
    });
    meter.reset(60_000, 10 * MB);

    assert.equal(
      meter.read({
        canEstimate: true,
        doneBytes: 12 * MB,
        nowMs: 61_000,
        remainingBytes: 18 * MB,
      }).bytesPerSecond,
      2 * MB,
    );
  });
});
