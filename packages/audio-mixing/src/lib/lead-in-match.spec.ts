import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  LEAD_IN_CAPTURE_FRAMES,
  locateLeadInStartPoint,
  matchLeadInWindow,
  sliceLeadInReference,
} from './lead-in-match.ts';

const SAMPLE_RATE = 8_000;

/** Deterministic noise, so every window is unlike every other. */
const noise = (length: number, seed = 1) => {
  let state = seed;

  return Float32Array.from({ length }, () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;

    return state / 1_073_741_824 - 1;
  });
};

const file = noise(SAMPLE_RATE * 10);
const reference = { samples: file, sampleRate: SAMPLE_RATE };

describe('lead-in match', () => {
  it('finds a window near where it was expected', () => {
    const at = Math.round(4.2 * SAMPLE_RATE);
    const match = matchLeadInWindow(
      reference,
      file.subarray(at, at + 1_024),
      4.25,
    );

    assert.ok(Math.abs(match.positionSeconds - 4.2) < 1e-9);
    assert.ok(match.score > 0.999);
  });

  it('works on a slice of the file that starts later', () => {
    const at = Math.round(4.2 * SAMPLE_RATE);
    const from = 3 * SAMPLE_RATE;
    const match = matchLeadInWindow(
      { ...reference, samples: file.subarray(from), startSeconds: 3 },
      file.subarray(at, at + 1_024),
      4.15,
    );

    assert.ok(Math.abs(match.positionSeconds - 4.2) < 1e-9);
  });

  it('times the start point from a capture at 1×', () => {
    // The element plays from 5.0 s; its first captured sample is at context
    // frame 80_000 (10 s). The start point is 5.5 s, so it plays at 10.5 s.
    const at = 5 * SAMPLE_RATE;
    const capture = {
      frame: 10 * SAMPLE_RATE,
      samples: file.slice(at, at + LEAD_IN_CAPTURE_FRAMES),
    };
    const match = locateLeadInStartPoint(reference, capture, {
      expectedSeconds: 5.04,
      startSeconds: 5.5,
      rate: 1,
    });

    assert.ok(Math.abs(match.startPointTime - 10.5) < 1e-9);
    assert.ok(match.score > 0.999);
  });

  it('times the start point at a shaped speed', () => {
    // At 2× each context second carries two file seconds. Built from copies
    // of the source, as a time-stretcher's output is, here by dropping every
    // other 1_024-sample block.
    const at = 5 * SAMPLE_RATE;
    const samples = new Float32Array(LEAD_IN_CAPTURE_FRAMES);

    for (let block = 0; block * 1_024 < samples.length; block += 1) {
      const from = at + block * 2_048;

      samples.set(file.subarray(from, from + 1_024), block * 1_024);
    }

    const match = locateLeadInStartPoint(
      reference,
      { frame: 10 * SAMPLE_RATE, samples },
      { expectedSeconds: 5, startSeconds: 6, rate: 2 },
    );

    assert.ok(Math.abs(match.startPointTime - 10.5) < 1e-9);
  });

  it('keeps only the file around the start point, clamped to the file', () => {
    const near = sliceLeadInReference(file, SAMPLE_RATE, 5, 1);
    const atStart = sliceLeadInReference(file, SAMPLE_RATE, 0.5, 1);

    assert.equal(near.startSeconds, 4);
    assert.equal(near.samples.length, 2 * SAMPLE_RATE);
    assert.equal(near.samples[0], file[4 * SAMPLE_RATE]);
    assert.equal(atStart.startSeconds, 0);
    assert.equal(atStart.samples.length, 1.5 * SAMPLE_RATE);
  });
});
