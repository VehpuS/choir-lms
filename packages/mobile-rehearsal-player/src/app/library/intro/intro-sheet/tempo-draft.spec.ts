import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { IntroTempo } from '@org/audio-library-models';

import {
  meterLabel,
  meterPresetOf,
  parseTypedBpm,
  reduceIntroTempo,
} from './tempo-draft';

const TEMPO: IntroTempo = {
  beatUnit: 4,
  beatsPerBar: 4,
  bpm: 128,
  source: 'musicxml',
};

describe('the Intro sheet tempo', () => {
  it('reads typed tempos and keeps them in range', () => {
    assert.equal(parseTypedBpm(' 96,5 '), 96.5);
    assert.equal(parseTypedBpm('400'), 300);
    assert.equal(parseTypedBpm(''), null);
    assert.equal(parseTypedBpm('fast'), null);
    assert.equal(parseTypedBpm('0'), null);
  });

  it('starts a tempo in 4/4 from a typed BPM', () => {
    assert.deepEqual(
      reduceIntroTempo(undefined, { bpm: 90, type: 'tempo-bpm-typed' }),
      { beatUnit: 4, beatsPerBar: 4, bpm: 90, source: 'manual' },
    );
  });

  it('makes a changed BPM the user’s own and keeps the meter and pickup', () => {
    const tempo = { ...TEMPO, beatsPerBar: 3, pickupBeat: 3 };

    assert.deepEqual(
      reduceIntroTempo(tempo, { direction: 1, type: 'tempo-bpm-stepped' }),
      { ...tempo, bpm: 129, source: 'manual' },
    );
    assert.equal(
      reduceIntroTempo(tempo, { factor: 0.5, type: 'tempo-bpm-scaled' })?.bpm,
      64,
    );
    assert.equal(
      reduceIntroTempo(undefined, { direction: 1, type: 'tempo-bpm-stepped' }),
      undefined,
    );
  });

  it('keeps the pickup inside a shorter bar', () => {
    const tempo = { ...TEMPO, pickupBeat: 4 };

    assert.equal(
      reduceIntroTempo(tempo, {
        meter: { beatUnit: 4, beatsPerBar: 3 },
        type: 'tempo-meter-changed',
      })?.pickupBeat,
      undefined,
    );
    assert.equal(
      reduceIntroTempo(
        { ...TEMPO, pickupBeat: 2 },
        { direction: -1, type: 'tempo-pickup-stepped' },
      )?.pickupBeat,
      undefined,
    );
    assert.equal(
      reduceIntroTempo(TEMPO, { direction: 1, type: 'tempo-pickup-stepped' })
        ?.pickupBeat,
      2,
    );
  });

  it('uses a source’s tempo and meter as they are', () => {
    assert.deepEqual(
      reduceIntroTempo(TEMPO, {
        candidate: { beatUnit: 8, beatsPerBar: 4, bpm: 68, source: 'midi' },
        type: 'tempo-candidate-used',
      }),
      { beatUnit: 8, beatsPerBar: 4, bpm: 68, source: 'midi' },
    );
  });

  it('names compound meters by their written signature', () => {
    assert.equal(meterLabel({ beatUnit: 8, beatsPerBar: 2 }), '6/8');
    assert.equal(meterLabel({ beatUnit: 8, beatsPerBar: 4 }), '12/8');
    assert.equal(meterLabel({ beatUnit: 4, beatsPerBar: 5 }), '5/4');
    assert.equal(meterPresetOf({ beatUnit: 8, beatsPerBar: 2 }), '6/8');
    assert.equal(meterPresetOf({ beatUnit: 4, beatsPerBar: 5 }), 'other');
    assert.equal(meterPresetOf(undefined), '4/4');
  });
});
