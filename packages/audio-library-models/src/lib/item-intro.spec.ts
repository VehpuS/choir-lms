import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEFAULT_TONE_LEVEL_DB,
  maxTrimStartMs,
  normalizeItemIntro,
  resolveTrackIntro,
  type ItemIntro,
} from './item-intro.ts';

const track = { kind: 'track' as const, durationMs: 60_000 };
const loop = { kind: 'loop' as const };

const leadInOf = (leadIn: unknown) =>
  normalizeItemIntro({ leadIn }, track)?.leadIn;
const tempoOf = (tempo: unknown) => normalizeItemIntro({ tempo }, track)?.tempo;
const toneOf = (tone: unknown) => normalizeItemIntro({ tone }, track)?.tone;
const trimOf = (trimStartMs: unknown, durationMs?: number) => {
  const owner = { kind: 'track' as const, durationMs };

  return normalizeItemIntro({ trimStartMs }, owner)?.trimStartMs;
};

const onlineMatch = {
  service: 'getsongbpm',
  id: 'abc',
  title: 'Bohemian Rhapsody',
  artist: 'Queen',
} as const;

const fullIntro: ItemIntro = {
  leadIn: {
    kind: 'count',
    unit: 'bars',
    length: 2,
    accentDownbeat: true,
    showVisualCount: true,
  },
  tempo: {
    bpm: 96,
    beatsPerBar: 4,
    beatUnit: 4,
    pickupBeat: 4,
    source: 'online',
    onlineMatch,
  },
  tone: {
    midi: 57,
    voice: 'organ',
    sustain: { kind: 'into-music', beats: 2 },
    levelDb: -12,
    source: 'score',
  },
  trimStartMs: 1400,
};

describe('normalizeItemIntro', () => {
  it('keeps a valid intro as it is', () => {
    assert.deepEqual(normalizeItemIntro(fullIntro, track), fullIntro);
  });

  it('returns undefined for anything that is not an intro', () => {
    for (const value of [undefined, null, 'intro', 3, [], {}]) {
      assert.equal(normalizeItemIntro(value, track), undefined);
    }
  });

  it('returns undefined when every part is malformed', () => {
    const malformed = {
      leadIn: { kind: 'drum-roll' },
      tempo: { bpm: 'fast' },
      tone: { voice: 'organ' },
      trimStartMs: 'soon',
    };

    assert.equal(normalizeItemIntro(malformed, track), undefined);
  });

  it('drops a malformed part and keeps the rest', () => {
    const intro = {
      leadIn: { kind: 'silent', seconds: 3 },
      tempo: { bpm: null },
    };

    assert.deepEqual(normalizeItemIntro(intro, track), {
      leadIn: { kind: 'silent', seconds: 3 },
    });
  });

  describe('lead-in', () => {
    it('clamps a silent lead-in to 0.5–30 s and rounds to tenths', () => {
      const seconds = (value: unknown) => {
        const leadIn = leadInOf({ kind: 'silent', seconds: value });

        return leadIn?.kind === 'silent' ? leadIn.seconds : undefined;
      };

      assert.equal(seconds(0.1), 0.5);
      assert.equal(seconds(45), 30);
      assert.equal(seconds(2.345), 2.3);
      assert.equal(seconds(Number.NaN), undefined);
    });

    it('clamps a count to 1–8 bars or 1–32 beats', () => {
      const count = (unit: unknown, length: unknown) => {
        const leadIn = leadInOf({ kind: 'count', unit, length });

        return leadIn?.kind === 'count' ? [leadIn.unit, leadIn.length] : null;
      };

      assert.deepEqual(count('bars', 12), ['bars', 8]);
      assert.deepEqual(count('bars', 0), ['bars', 1]);
      assert.deepEqual(count('beats', 40), ['beats', 32]);
      assert.deepEqual(count('beats', 6.4), ['beats', 6]);
      // An unknown unit is read as bars, and a missing length as the minimum.
      assert.deepEqual(count('minutes', undefined), ['bars', 1]);
    });

    it('turns the accent and the visual count on unless they are false', () => {
      assert.deepEqual(leadInOf({ kind: 'count', length: 1 }), {
        kind: 'count',
        unit: 'bars',
        length: 1,
        accentDownbeat: true,
        showVisualCount: true,
      });

      const quiet = leadInOf({
        kind: 'count',
        length: 1,
        accentDownbeat: false,
        showVisualCount: false,
      });

      assert.equal(quiet?.kind === 'count' && quiet.accentDownbeat, false);
      assert.equal(quiet?.kind === 'count' && quiet.showVisualCount, false);
    });
  });

  describe('tempo', () => {
    it('clamps the BPM to 20–300 and rounds to tenths', () => {
      assert.equal(tempoOf({ bpm: 5 })?.bpm, 20);
      assert.equal(tempoOf({ bpm: 400 })?.bpm, 300);
      assert.equal(tempoOf({ bpm: 64.24 })?.bpm, 64.2);
      assert.equal(tempoOf({ bpm: 0 }), undefined);
      assert.equal(tempoOf({ bpm: -90 }), undefined);
    });

    it('fills the meter and source with defaults', () => {
      const odd = { bpm: 120, beatsPerBar: 40, beatUnit: 3, source: 'ai' };

      assert.deepEqual(tempoOf({ bpm: 120 }), {
        bpm: 120,
        beatsPerBar: 4,
        beatUnit: 4,
        source: 'manual',
      });
      assert.deepEqual(tempoOf(odd), {
        bpm: 120,
        beatsPerBar: 16,
        beatUnit: 4,
        source: 'manual',
      });
    });

    it('keeps a pickup inside the bar and leaves out beat 1', () => {
      const pickup = (beatsPerBar: number, pickupBeat: unknown) =>
        tempoOf({ bpm: 60, beatsPerBar, pickupBeat })?.pickupBeat;

      assert.equal(pickup(4, 4), 4);
      assert.equal(pickup(3, 4), 3);
      assert.equal(pickup(4, 1), undefined);
      assert.equal(pickup(4, 0), undefined);
      assert.equal(pickup(4, 'two'), undefined);
    });

    it('keeps the online match only for an online tempo with a full match', () => {
      const matchOf = (source: string, match: unknown) =>
        tempoOf({ bpm: 120, source, onlineMatch: match })?.onlineMatch;
      const otherService = { ...onlineMatch, service: 'spotify' };

      assert.deepEqual(matchOf('online', onlineMatch), onlineMatch);
      assert.equal(matchOf('tap', onlineMatch), undefined);
      assert.equal(matchOf('online', otherService), undefined);
      assert.equal(matchOf('online', { ...onlineMatch, id: '' }), undefined);
    });
  });

  describe('starting tone', () => {
    it('clamps the note to the piano and fills the defaults', () => {
      assert.deepEqual(toneOf({ midi: 130 }), {
        midi: 108,
        voice: 'organ',
        sustain: { kind: 'first-beat' },
        levelDb: DEFAULT_TONE_LEVEL_DB,
        source: 'piano',
      });
      assert.equal(toneOf({ midi: 10.6 })?.midi, 21);
    });

    it('drops a tone without a note', () => {
      assert.equal(toneOf({ midi: 'A3' }), undefined);
    });

    it('reads each sustain and clamps the beats into the music', () => {
      const sustain = (value: unknown) =>
        toneOf({ midi: 57, sustain: value })?.sustain;

      assert.deepEqual(sustain({ kind: 'until-music' }), {
        kind: 'until-music',
      });
      assert.deepEqual(sustain({ kind: 'into-music', beats: 40 }), {
        kind: 'into-music',
        beats: 16,
      });
      assert.deepEqual(sustain({ kind: 'into-music' }), {
        kind: 'into-music',
        beats: 1,
      });
      assert.deepEqual(sustain({ kind: 'forever' }), { kind: 'first-beat' });
    });

    it('clamps the level to −40…0 dB', () => {
      assert.equal(toneOf({ midi: 57, levelDb: 6 })?.levelDb, 0);
      assert.equal(toneOf({ midi: 57, levelDb: -80 })?.levelDb, -40);
      assert.equal(toneOf({ midi: 57, levelDb: -6.4 })?.levelDb, -6);
    });
  });

  describe('start trim', () => {
    it('clamps the trim to between 0 and one second before the end', () => {
      assert.equal(trimOf(1400.4, 60_000), 1400);
      assert.equal(trimOf(70_000, 60_000), 59_000);
      assert.equal(trimOf(-20, 60_000), undefined);
      assert.equal(trimOf(0, 60_000), undefined);
      // A track shorter than a second has no room to trim.
      assert.equal(trimOf(500, 800), undefined);
      // Without a known duration only the lower bound applies.
      assert.equal(trimOf(90_000), 90_000);
    });

    it('never keeps a trim on a loop', () => {
      const intro = {
        leadIn: { kind: 'silent', seconds: 1 },
        trimStartMs: 1400,
      };

      assert.deepEqual(normalizeItemIntro(intro, loop), {
        leadIn: { kind: 'silent', seconds: 1 },
      });
      assert.equal(normalizeItemIntro({ trimStartMs: 1400 }, loop), undefined);
    });

    it('allows no trim past the end', () => {
      assert.equal(maxTrimStartMs(60_000), 59_000);
      assert.equal(maxTrimStartMs(400), 0);
      assert.equal(maxTrimStartMs(undefined), Number.POSITIVE_INFINITY);
    });
  });
});

describe('resolveTrackIntro', () => {
  const parentIntro: ItemIntro = { leadIn: { kind: 'silent', seconds: 2 } };
  const ownIntro: ItemIntro = { leadIn: { kind: 'silent', seconds: 5 } };
  const adjustment = { sourceRef: 'parent' };
  const parent = { intro: parentIntro };

  it('uses the track’s own intro', () => {
    assert.equal(resolveTrackIntro({ intro: ownIntro }), ownIntro);
  });

  it('gives an adjusted track without an intro its parent’s', () => {
    assert.equal(resolveTrackIntro({ adjustment }, parent), parentIntro);
  });

  it('prefers an adjusted track’s own intro', () => {
    const adjusted = { adjustment, intro: ownIntro };

    assert.equal(resolveTrackIntro(adjusted, parent), ownIntro);
  });

  it('does not give a plain track another track’s intro', () => {
    assert.equal(resolveTrackIntro({}, parent), undefined);
  });
});
