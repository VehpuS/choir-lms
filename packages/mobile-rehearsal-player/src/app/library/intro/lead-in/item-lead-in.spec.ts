import type {
  DriveAudioSource,
  IntroLookup,
  ItemIntro,
  PlayableItem,
} from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  resolveIntroPreviewLeadIn,
  resolveItemLeadIn,
} from './item-lead-in.js';

const noLookup: IntroLookup = { track: () => undefined, loop: () => undefined };

const track = (intro: ItemIntro | undefined, startMs = 0) =>
  ({
    id: 'track:s1',
    kind: 'track',
    source: { id: 's1', name: 'Snow', intro } as DriveAudioSource,
    range: { startMs, endMs: 60_000 },
  }) as unknown as PlayableItem;

const count: ItemIntro = {
  leadIn: {
    kind: 'count',
    unit: 'bars',
    length: 1,
    accentDownbeat: true,
    showVisualCount: true,
  },
  tempo: { bpm: 120, beatsPerBar: 4, beatUnit: 4, source: 'manual' },
  trimStartMs: 1_160,
};

const resolve = (item: PlayableItem, overrides = {}) =>
  resolveItemLeadIn({
    item,
    kind: 'start',
    playIntros: true,
    lookup: noLookup,
    speedMultiplier: 1,
    pitchSemitones: 0,
    ...overrides,
  });

const twoBars: ItemIntro = {
  ...count,
  leadIn: {
    kind: 'count',
    unit: 'bars',
    length: 2,
    accentDownbeat: true,
    showVisualCount: true,
  },
};

describe('item lead-in', () => {
  it('plans the count and starts the track at its start point', () => {
    const leadIn = resolve(track(count));

    assert.equal(leadIn?.plan?.totalMs, 2_000);
    assert.equal(leadIn?.startSeconds, 1.16);
  });

  it('counts at the speed the item plays at', () => {
    assert.equal(
      resolve(track(count), { speedMultiplier: 0.5 })?.plan?.totalMs,
      4_000,
    );
  });

  it('plays nothing when continuing inside the item or with intros off', () => {
    assert.equal(resolve(track(count), { kind: 'resume' }), null);
    assert.equal(resolve(track(count), { playIntros: false }), null);
    assert.equal(resolve(track(undefined)), null);
  });

  it('only moves the start when the intro has nothing to sound', () => {
    assert.deepEqual(resolve(track({ trimStartMs: 500 })), {
      plan: null,
      startSeconds: 0.5,
    });
  });

  it('starts a track without a start point at its own start', () => {
    const noTrim: ItemIntro = { ...count, trimStartMs: undefined };

    assert.equal(resolve(track(noTrim, 3_000))?.startSeconds, 3);
  });

  it("counts a loop into the loop's own start", () => {
    const loop = {
      ...track(undefined, 12_000),
      id: 'loop:l1',
      kind: 'loop',
      loopId: 'l1',
    } as unknown as PlayableItem;
    const leadIn = resolve(loop, {
      lookup: { track: () => undefined, loop: () => ({ intro: count }) },
    });

    assert.equal(leadIn?.startSeconds, 12);
    assert.equal(leadIn?.plan?.totalMs, 2_000);
  });
});

describe('intro preview lead-in', () => {
  it("plays the edited intro's last bar to its start point, at the item's speed", () => {
    const leadIn = resolveIntroPreviewLeadIn({
      item: track(undefined),
      intro: twoBars,
      speedMultiplier: 0.5,
      pitchSemitones: 0,
    });

    assert.equal(leadIn.startSeconds, 1.16);
    assert.equal(leadIn.plan?.beats.length, 4);
    assert.equal(leadIn.plan?.beats[0]?.bar, 2);
    assert.equal(leadIn.plan?.totalMs, 4_000);
  });
});
