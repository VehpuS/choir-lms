import type {
  DriveAudioSource,
  IntroLookup,
  ItemIntro,
  PlayableItem,
} from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveRestartPointSeconds } from './restart-point.js';

const noLookup: IntroLookup = { track: () => undefined, loop: () => undefined };

const intro: ItemIntro = {
  leadIn: {
    kind: 'count',
    unit: 'bars',
    length: 1,
    accentDownbeat: true,
    showVisualCount: true,
  },
  tempo: { bpm: 120, beatsPerBar: 4, beatUnit: 4, source: 'manual' },
  trimStartMs: 3_000,
};

const track = (value: ItemIntro | undefined) =>
  ({
    id: 'track:s1',
    kind: 'track',
    source: {
      driveFileId: 'f1',
      id: 's1',
      intro: value,
      name: 'Alto',
    } as DriveAudioSource,
    range: { startMs: 0, endMs: 60_000 },
  }) as unknown as PlayableItem;

const dependencies = (playIntros: boolean) => ({
  getIntroContext: async () => ({ lookup: noLookup, playIntros }),
  getShaping: () => ({ pitchSemitones: 0, speedMultiplier: 1 }),
});

describe('restart point', () => {
  it("waits at the intro's start point when the next start plays the intro", async () => {
    assert.equal(
      await resolveRestartPointSeconds(track(intro), dependencies(true)),
      3,
    );
  });

  it("waits at the item's own start with Play intros off or no intro", async () => {
    assert.equal(
      await resolveRestartPointSeconds(track(intro), dependencies(false)),
      0,
    );
    assert.equal(
      await resolveRestartPointSeconds(track(undefined), dependencies(true)),
      0,
    );
  });
});
