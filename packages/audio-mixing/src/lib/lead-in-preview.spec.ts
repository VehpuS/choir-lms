import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { IntroTone, ItemIntro } from '@org/audio-library-models';

import { planLeadIn } from './lead-in-plan.ts';
import { lastBarOfLeadIn, PREVIEW_SILENCE_MS } from './lead-in-preview.ts';

const tempo = {
  bpm: 120,
  beatsPerBar: 4,
  beatUnit: 4,
  source: 'manual',
} as const;
const countIntro = (extra: Partial<ItemIntro> = {}): ItemIntro => ({
  leadIn: {
    kind: 'count',
    unit: 'bars',
    length: 2,
    accentDownbeat: true,
    showVisualCount: true,
  },
  tempo,
  ...extra,
});
const tone = (sustain: IntroTone['sustain']): IntroTone => ({
  midi: 57,
  voice: 'organ',
  sustain,
  levelDb: -12,
  source: 'piano',
});

describe('lastBarOfLeadIn', () => {
  it("keeps a count's last bar, with its bar numbers", () => {
    const plan = lastBarOfLeadIn(
      planLeadIn({ intro: { ...countIntro(), trimStartMs: 1_200 } }),
    );

    assert.equal(plan.totalMs, 2_000);
    assert.equal(plan.trackStartMs, 2_000);
    assert.equal(plan.trackOffsetMs, 1_200);
    assert.deepEqual(
      plan.beats.map(({ atMs, bar, beatInBar }) => [atMs, bar, beatInBar]),
      [
        [0, 2, 1],
        [500, 2, 2],
        [1_000, 2, 3],
        [1_500, 2, 4],
      ],
    );
  });

  it('keeps a pickup bar as it is, at any speed', () => {
    const plan = lastBarOfLeadIn(
      planLeadIn({
        intro: countIntro({ tempo: { ...tempo, pickupBeat: 3 } }),
        speedMultiplier: 0.5,
      }),
    );

    assert.deepEqual(
      plan.beats.map(({ atMs, beatInBar }) => [atMs, beatInBar]),
      [
        [0, 1],
        [1_000, 2],
      ],
    );
    assert.equal(plan.totalMs, 2_000);
  });

  it('carries a tone that reaches the music, and drops one that ends before', () => {
    const intoMusic = lastBarOfLeadIn(
      planLeadIn({
        intro: countIntro({ tone: tone({ kind: 'until-music' }) }),
      }),
    );
    const firstBeat = lastBarOfLeadIn(
      planLeadIn({
        intro: countIntro({ tone: tone({ kind: 'first-beat' }) }),
      }),
    );

    assert.equal(intoMusic.tone?.startMs, 0);
    assert.equal(intoMusic.tone?.endMs, 2_000);
    assert.equal(firstBeat.tone, null);
  });

  it('keeps the last second of a silence', () => {
    const plan = lastBarOfLeadIn(
      planLeadIn({ intro: { leadIn: { kind: 'silent', seconds: 3 } } }),
    );

    assert.equal(plan.totalMs, PREVIEW_SILENCE_MS);
    assert.equal(plan.trackStartMs, PREVIEW_SILENCE_MS);
  });

  it('leaves a one-bar count, a tone alone and no intro as they are', () => {
    const oneBar = planLeadIn({
      intro: countIntro({
        leadIn: {
          kind: 'count',
          unit: 'bars',
          length: 1,
          accentDownbeat: true,
          showVisualCount: true,
        },
      }),
    });
    const toneOnly = planLeadIn({
      intro: { tempo, tone: tone({ kind: 'first-beat' }) },
    });
    const none = planLeadIn({ intro: undefined });

    assert.equal(lastBarOfLeadIn(oneBar), oneBar);
    assert.equal(lastBarOfLeadIn(toneOnly), toneOnly);
    assert.equal(lastBarOfLeadIn(none), none);
  });
});
