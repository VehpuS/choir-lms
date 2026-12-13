import type { LeadInCapture } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  runLeadInClosedLoop,
  type LeadInClosedLoopOptions,
} from './lead-in-closed-loop.js';

const SAMPLE_RATE = 1_000;

/**
 * A pretend element whose start point arrives at `arrival`, moved by rate
 * nudges as a real one would be. Each capture is matched exactly.
 */
const createHarness = (
  arrival: number,
  overrides: Partial<LeadInClosedLoopOptions> = {},
) => {
  const clock = { currentTime: 10.6 };
  const rates: number[] = [];
  const expected: number[] = [];
  let currentRate = 1;
  let truth = arrival;
  const options: LeadInClosedLoopOptions = {
    clock,
    sampleRate: SAMPLE_RATE,
    entryAt: 12,
    start: { seekSeconds: 28.5, arrivalTime: 12 },
    trackOffsetSeconds: 30,
    rate: 1,
    setRate: (rate) => {
      rates.push(rate);
      currentRate = rate;
    },
    capture: async () => {
      clock.currentTime += 0.2;

      return {
        frame: Math.round(clock.currentTime * SAMPLE_RATE),
        samples: new Float32Array(1),
      } satisfies LeadInCapture;
    },
    locate: (_capture, expectedSeconds) => {
      expected.push(expectedSeconds);

      return { startPointTime: truth, score: 0.9 };
    },
    wait: async (seconds) => {
      // Playing at currentRate for `seconds` gains (rate − 1) × seconds.
      truth -= (currentRate - 1) * seconds;
      clock.currentTime += seconds;
    },
    ...overrides,
  };

  return { clock, expected, options, rates };
};

describe('lead-in closed loop', () => {
  it('leaves a start within 10 ms alone', async () => {
    const { options, rates } = createHarness(12.006);
    const result = await runLeadInClosedLoop(options);

    assert.equal(result.predictedErrors.length, 1);
    assert.deepEqual(rates, []);
  });

  it('nudges a late start faster, then back to the item speed', async () => {
    const { options, rates } = createHarness(12.06);
    const result = await runLeadInClosedLoop(options);

    assert.ok(rates[0] > 1);
    assert.equal(rates[1], 1);
    assert.ok(Math.abs(result.arrivalTime - 12) < 0.01);
    assert.ok(Math.abs(result.predictedErrors.at(-1) ?? 1) < 0.01);
  });

  it('nudges an early start slower, by at most 25%', async () => {
    const { options, rates } = createHarness(11.6);

    await runLeadInClosedLoop(options);

    assert.equal(rates[0], 0.75);
  });

  it('expects the first capture at the seek, then where the model says', async () => {
    const { expected, options } = createHarness(12.06);

    await runLeadInClosedLoop(options);

    assert.equal(expected[0], 28.5);
    assert.equal(expected.length, 2);
  });

  it('stops correcting when too little time is left', async () => {
    const { clock, options, rates } = createHarness(12.2, {
      start: { seekSeconds: 29.8, arrivalTime: 12 },
    });

    clock.currentTime = 11.6;
    await runLeadInClosedLoop(options);

    assert.deepEqual(rates, []);
  });

  it('corrects nothing from a capture that matches nothing', async () => {
    const { options, rates } = createHarness(12.2, {
      locate: () => ({ startPointTime: 11, score: 0.1 }),
    });
    const result = await runLeadInClosedLoop(options);

    assert.deepEqual(rates, []);
    assert.deepEqual(result.predictedErrors, []);
    assert.equal(result.arrivalTime, 12);
  });

  it('stops when cancelled', async () => {
    const { options, rates } = createHarness(12.2, { isCancelled: () => true });

    await runLeadInClosedLoop(options);

    assert.deepEqual(rates, []);
  });
});
