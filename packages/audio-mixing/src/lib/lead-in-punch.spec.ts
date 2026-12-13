import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  IntroTempo,
  IntroTone,
  ItemIntro,
} from '@org/audio-library-models';

import { planPunchLeadIn } from './lead-in-punch.ts';

const tempo: IntroTempo = {
  bpm: 120,
  beatsPerBar: 4,
  beatUnit: 4,
  source: 'manual',
};
const tone: IntroTone = {
  midi: 57,
  voice: 'organ',
  sustain: { kind: 'until-music' },
  levelDb: -12,
  source: 'piano',
};
const intro: ItemIntro = { tempo, tone };
const atMs = (plan: { beats: { atMs: number }[] }) =>
  plan.beats.map((beat) => beat.atMs);

describe('planPunchLeadIn', () => {
  it('plays the pre-roll as the track alone without a count or note', () => {
    assert.equal(
      planPunchLeadIn({
        intro,
        countIn: false,
        startingNote: false,
        inMs: 30_000,
        preRollMs: 3_000,
      }),
      null,
    );
  });

  it('ends a one-bar count on In, over the pre-roll’s track audio', () => {
    const punch = planPunchLeadIn({
      intro,
      countIn: true,
      startingNote: false,
      inMs: 30_000,
      preRollMs: 3_000,
    });

    assert.equal(punch?.addedCount, false);
    assert.equal(punch?.plan.totalMs, 3_000);
    assert.deepEqual(punch && atMs(punch.plan), [1_000, 1_500, 2_000, 2_500]);
    // The track plays the whole pre-roll, from the start of the lead-in.
    assert.equal(punch?.plan.trackStartMs, 0);
    assert.equal(punch?.plan.trackOffsetMs, 27_000);
  });

  it('starts the track earlier when the count is longer than the pre-roll, at any speed', () => {
    const punch = planPunchLeadIn({
      intro: {
        ...intro,
        leadIn: {
          kind: 'count',
          unit: 'bars',
          length: 2,
          accentDownbeat: true,
          showVisualCount: true,
        },
      },
      countIn: true,
      startingNote: false,
      inMs: 30_000,
      preRollMs: 2_000,
      speedMultiplier: 0.5,
    });

    // Two bars at 60 BPM of the clock are 8 s; they cover 4 s of the track.
    assert.equal(punch?.plan.totalMs, 8_000);
    assert.equal(punch?.plan.trackOffsetMs, 26_000);
    assert.equal(punch?.plan.trackStartMs, 0);
    assert.equal(punch?.plan.beats.at(-1)?.atMs, 7_000);
  });

  it('synthesizes the time before the track when In is closer to the start than the pre-roll', () => {
    const punch = planPunchLeadIn({
      intro,
      countIn: true,
      startingNote: false,
      inMs: 1_000,
      preRollMs: 3_000,
    });

    // 2 s are missing, so one bar (2 s) is still enough; the track starts at
    // 0, 2 s into the lead-in, under the end of the count.
    assert.equal(punch?.plan.totalMs, 3_000);
    assert.equal(punch?.plan.trackStartMs, 2_000);
    assert.equal(punch?.plan.trackOffsetMs, 0);
    assert.equal(punch?.plan.trackLeadMs, 1_000);
  });

  it('adds a count that covers the missing time when In is close and there is a tempo', () => {
    const punch = planPunchLeadIn({
      intro,
      countIn: false,
      startingNote: false,
      inMs: 500,
      preRollMs: 5_000,
    });

    assert.equal(punch?.addedCount, true);
    // 4.5 s missing: three bars of 2 s.
    assert.equal(punch?.plan.beats.length, 12);
    assert.equal(punch?.plan.totalMs, 6_000);
    assert.equal(punch?.plan.trackOffsetMs, 0);

    assert.equal(
      planPunchLeadIn({
        intro: undefined,
        countIn: false,
        startingNote: false,
        inMs: 500,
        preRollMs: 5_000,
      }),
      null,
    );
  });

  it('counts at the tempo set in the sheet when the track has none, without its pickup', () => {
    const punch = planPunchLeadIn({
      intro: undefined,
      countIn: true,
      startingNote: true,
      tempo: { ...tempo, bpm: 60, beatsPerBar: 3, pickupBeat: 3 },
      inMs: 30_000,
      preRollMs: 3_000,
    });

    assert.deepEqual(punch && atMs(punch.plan), [0, 1_000, 2_000]);
    assert.deepEqual(
      punch?.plan.beats.map(({ beatInBar }) => beatInBar),
      [1, 2, 3],
    );
    // No intro, so no starting note to play.
    assert.equal(punch?.plan.tone, null);
  });

  it('holds the starting note up to In, at the item’s pitch', () => {
    const punch = planPunchLeadIn({
      intro,
      countIn: false,
      startingNote: true,
      inMs: 30_000,
      preRollMs: 3_000,
      pitchSemitones: 2,
    });

    // A note alone gets one beat, at the end of the pre-roll.
    assert.equal(punch?.plan.beats.length, 0);
    assert.equal(punch?.plan.tone?.midi, 59);
    assert.equal(punch?.plan.tone?.startMs, 2_500);
    assert.equal(punch?.plan.tone?.endMs, 3_000);
  });
});
