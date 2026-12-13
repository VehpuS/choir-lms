import type { ItemIntro } from '@org/audio-library-models';
import type { PunchRange } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  PUNCH_LEAD_IN_EARLY_MS,
  punchLeadInFor,
  withLeadInStart,
} from './punch-lead-in.js';

const intro: ItemIntro = {
  tempo: { bpm: 120, beatsPerBar: 4, beatUnit: 4, source: 'manual' },
};
const range: PunchRange = {
  inMs: 1_000,
  outMs: 10_000,
  preRollMs: 3_000,
  keepPlayingAfterOut: false,
  countIn: true,
};

describe('punch lead-in', () => {
  it('plays from where the lead-in may start the track, at any speed', () => {
    assert.equal(withLeadInStart(range, intro).playFromMs, 0);
    assert.equal(
      withLeadInStart({ ...range, inMs: 30_000, preRollMs: 1_000 }, intro)
        .playFromMs,
      28_000 - PUNCH_LEAD_IN_EARLY_MS,
    );
    assert.equal(
      punchLeadInFor({ ...range, inMs: 30_000, preRollMs: 1_000 }, intro, {
        speedMultiplier: 0.5,
        pitchSemitones: 0,
      })?.plan.trackOffsetMs,
      28_000,
    );
  });

  it('leaves a range with nothing to sound as it was', () => {
    const plain = { ...range, countIn: false, inMs: 30_000 };

    assert.equal(withLeadInStart(plain, intro), plain);
  });
});
