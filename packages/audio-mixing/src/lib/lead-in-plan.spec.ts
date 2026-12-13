import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  IntroLeadIn,
  IntroTempo,
  IntroTone,
  ItemIntro,
} from '@org/audio-library-models';

import {
  planLeadIn,
  TONE_FADE_OUT_MS,
  TONE_RELEASE_MS,
  UNTIMED_TONE_BEAT_MS,
} from './lead-in-plan.ts';

type CountLeadIn = Extract<IntroLeadIn, { kind: 'count' }>;

const count = (
  length: number,
  unit: 'bars' | 'beats' = 'bars',
): CountLeadIn => ({
  kind: 'count',
  unit,
  length,
  accentDownbeat: true,
  showVisualCount: true,
});

const tempo = (bpm: number, extra: Partial<IntroTempo> = {}): IntroTempo => ({
  bpm,
  beatsPerBar: 4,
  beatUnit: 4,
  source: 'manual',
  ...extra,
});

const A3 = 57;
const tone = (sustain: IntroTone['sustain']): IntroTone => ({
  midi: A3,
  voice: 'organ',
  sustain,
  levelDb: -12,
  source: 'piano',
});

const times = (intro: ItemIntro, speedMultiplier = 1) =>
  planLeadIn({ intro, speedMultiplier }).beats.map(({ atMs }) => atMs);

describe('planLeadIn', () => {
  it('plans nothing for an item without an intro', () => {
    const plan = planLeadIn({ intro: undefined });

    assert.equal(plan.totalMs, 0);
    assert.deepEqual(plan.beats, []);
    assert.equal(plan.tone, null);
    assert.equal(plan.trackStartMs, 0);
    assert.equal(plan.trackOffsetMs, 0);
  });

  it('counts two bars of 4/4 at 96 BPM with accented downbeats', () => {
    const plan = planLeadIn({ intro: { leadIn: count(2), tempo: tempo(96) } });

    assert.equal(plan.beats.length, 8);
    assert.equal(plan.beatMs, 625);
    assert.equal(plan.totalMs, 5000);
    assert.equal(plan.trackStartMs, 5000);
    assert.deepEqual(
      plan.beats.map(({ bar, beatInBar, accent }) => [bar, beatInBar, accent]),
      [
        [1, 1, true],
        [1, 2, false],
        [1, 3, false],
        [1, 4, false],
        [2, 1, true],
        [2, 2, false],
        [2, 3, false],
        [2, 4, false],
      ],
    );
    assert.equal(plan.showVisualCount, true);
  });

  it('stops the count before the pickup beat', () => {
    const intro = {
      leadIn: count(1),
      tempo: tempo(60, { pickupBeat: 4 }),
    };
    const plan = planLeadIn({ intro });

    assert.deepEqual(times(intro), [0, 1000, 2000]);
    assert.deepEqual(
      plan.beats.map(({ beatInBar }) => beatInBar),
      [1, 2, 3],
    );
    assert.equal(plan.trackStartMs, 3000);
  });

  it('numbers a count in beats so the beat before the music is the last', () => {
    const plan = planLeadIn({
      intro: { leadIn: count(6, 'beats'), tempo: tempo(120) },
    });

    assert.deepEqual(
      plan.beats.map(({ beatInBar }) => beatInBar),
      [3, 4, 1, 2, 3, 4],
    );
    assert.equal(plan.totalMs, 3000);
  });

  it('leaves the accent off when the intro turns it off', () => {
    const leadIn: CountLeadIn = { ...count(1), accentDownbeat: false };
    const plan = planLeadIn({ intro: { leadIn, tempo: tempo(60) } });

    assert.equal(
      plan.beats.some(({ accent }) => accent),
      false,
    );
  });

  it('waits out a silent lead-in at any speed', () => {
    const intro: ItemIntro = { leadIn: { kind: 'silent', seconds: 3 } };

    for (const speedMultiplier of [1, 0.5]) {
      const plan = planLeadIn({ intro, speedMultiplier });

      assert.equal(plan.totalMs, 3000);
      assert.deepEqual(plan.beats, []);
      assert.equal(plan.trackStartMs, 3000);
    }
  });

  it('plays nothing for a count without a tempo', () => {
    const plan = planLeadIn({ intro: { leadIn: count(2) } });

    assert.equal(plan.totalMs, 0);
    assert.equal(plan.beatMs, null);
    assert.equal(plan.showVisualCount, false);
  });

  it('runs the count at the item’s speed and transposes the tone', () => {
    const plan = planLeadIn({
      intro: {
        leadIn: count(1),
        tempo: tempo(100),
        tone: tone({ kind: 'first-beat' }),
      },
      speedMultiplier: 0.8,
      pitchSemitones: -2,
    });

    // 100 BPM at 0.80× is 80 BPM.
    assert.equal(plan.beatMs, 750);
    assert.deepEqual(
      times({ leadIn: count(1), tempo: tempo(100) }, 0.8),
      [0, 750, 1500, 2250],
    );
    // A3 two semitones down is G3.
    assert.equal(plan.tone?.midi, 55);
  });

  describe('starting tone', () => {
    const intro = (sustain: Parameters<typeof tone>[0]): ItemIntro => ({
      leadIn: count(1),
      tempo: tempo(120),
      tone: tone(sustain),
    });

    it('sounds for the first beat', () => {
      const plan = planLeadIn({ intro: intro({ kind: 'first-beat' }) });

      assert.deepEqual(
        plan.tone && [plan.tone.startMs, plan.tone.endMs],
        [0, 500],
      );
      assert.equal(plan.tone?.fadeStartMs, 500 - TONE_RELEASE_MS);
    });

    it('sounds until the music starts', () => {
      const plan = planLeadIn({ intro: intro({ kind: 'until-music' }) });

      assert.equal(plan.tone?.endMs, plan.totalMs);
    });

    it('carries into the music for its beats and then fades out', () => {
      const plan = planLeadIn({
        intro: intro({ kind: 'into-music', beats: 2 }),
      });

      // The music enters at 2 s; two beats at 120 BPM take one more second.
      assert.equal(plan.totalMs, 2000);
      assert.equal(plan.tone?.fadeStartMs, 3000);
      assert.equal(plan.tone?.endMs, 3000 + TONE_FADE_OUT_MS);
    });

    it('gets a beat of its own when the intro has no lead-in', () => {
      const timed = planLeadIn({
        intro: { tempo: tempo(120), tone: tone({ kind: 'first-beat' }) },
      });
      const untimed = planLeadIn({
        intro: { tone: tone({ kind: 'until-music' }) },
      });

      assert.equal(timed.totalMs, 500);
      assert.equal(timed.tone?.endMs, 500);
      assert.equal(untimed.totalMs, UNTIMED_TONE_BEAT_MS);
      assert.equal(untimed.tone?.endMs, UNTIMED_TONE_BEAT_MS);
    });

    it('keeps a transposed tone on the piano', () => {
      const plan = planLeadIn({
        intro: { tone: { ...tone({ kind: 'first-beat' }), midi: 106 } },
        pitchSemitones: 12,
      });

      assert.equal(plan.tone?.midi, 108);
    });
  });

  it('starts a trimmed track from its trim, after the lead-in', () => {
    const plan = planLeadIn({
      intro: { leadIn: { kind: 'silent', seconds: 2 }, trimStartMs: 1400 },
    });

    assert.equal(plan.trackStartMs, 2000);
    assert.equal(plan.trackOffsetMs, 1400);
    assert.equal(plan.trackLeadMs, 0);
  });

  describe('punch pre-roll', () => {
    const intro: ItemIntro = { leadIn: count(3, 'beats'), tempo: tempo(60) };

    it('synthesizes the time a punch near the start is missing', () => {
      // `In` at 1.5 s with a 3 s count.
      const plan = planLeadIn({
        intro,
        availableMs: 1500,
        entryTrackMs: 1500,
      });

      assert.equal(plan.totalMs, 3000);
      assert.equal(plan.trackStartMs, 1500);
      assert.equal(plan.trackOffsetMs, 0);
      assert.equal(plan.trackLeadMs, 1500);
    });

    it('plays the track under the whole count when there is room', () => {
      const plan = planLeadIn({
        intro,
        availableMs: 20_000,
        entryTrackMs: 20_000,
      });

      assert.equal(plan.trackStartMs, 0);
      assert.equal(plan.trackOffsetMs, 17_000);
      assert.equal(plan.trackLeadMs, 3000);
    });

    it('measures the track’s audio at the item’s speed', () => {
      // At 0.5× the 3 beats take 6 s and cover 3 s of the track's audio.
      const plan = planLeadIn({
        intro,
        speedMultiplier: 0.5,
        availableMs: 2000,
        entryTrackMs: 2000,
      });

      assert.equal(plan.totalMs, 6000);
      assert.equal(plan.trackLeadMs, 2000);
      assert.equal(plan.trackStartMs, 2000);
      assert.equal(plan.trackOffsetMs, 0);
    });
  });
});
