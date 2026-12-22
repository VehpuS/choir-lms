import type { LeadInPlan } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  describeLeadInCountLine,
  getLeadInCountModel,
} from './lead-in-count-model.js';

const beat = (atMs: number, bar: number, beatInBar: number) => ({
  atMs,
  bar,
  beatInBar,
  accent: beatInBar === 1,
});

/** Two bars of 4/4 at 120 BPM with the music in on beat 4 of bar 2. */
const count: LeadInPlan = {
  totalMs: 3_500,
  beatMs: 500,
  beats: [
    beat(0, 1, 1),
    beat(500, 1, 2),
    beat(1_000, 1, 3),
    beat(1_500, 1, 4),
    beat(2_000, 2, 1),
    beat(2_500, 2, 2),
    beat(3_000, 2, 3),
  ],
  showVisualCount: true,
  tone: {
    midi: 57,
    voice: 'organ',
    levelDb: -12,
    startMs: 3_000,
    fadeStartMs: 3_420,
    endMs: 3_500,
  },
  trackStartMs: 3_500,
  trackOffsetMs: 1_160,
  trackLeadMs: 0,
};

describe('lead-in count model', () => {
  it('shows the beat, the bar and the beats counted so far', () => {
    const model = getLeadInCountModel(count, 2_600);

    assert.equal(model?.ring, '2');
    assert.equal(model?.barLabel, 'Bar 2 of 2');
    assert.deepEqual(model?.dots, [true, true, false, false]);
    assert.equal(model?.isAccent, false);
    assert.equal(model?.note, null);
    assert.equal(model?.accessibilityLabel, 'Intro, bar 2 of 2, beat 2');
  });

  it('marks a bar’s first beat and shows the note while it sounds', () => {
    assert.equal(getLeadInCountModel(count, 2_000)?.isAccent, true);

    const withNote = getLeadInCountModel(count, 3_100);

    assert.equal(withNote?.note, 'A3');
    assert.equal(
      withNote?.accessibilityLabel,
      'Intro, bar 2 of 2, beat 3, starting note A3',
    );
  });

  it('waits on the first beat, unlit, before the first click', () => {
    const model = getLeadInCountModel(count, -80);

    assert.equal(model?.ring, '1');
    assert.deepEqual(model?.dots, [false, false, false, false]);
    assert.equal(model?.isAccent, false);
  });

  it('hides once the music is in, or when the intro hides its count', () => {
    assert.equal(getLeadInCountModel(count, 3_500), null);
    assert.equal(
      getLeadInCountModel({ ...count, showVisualCount: false }, 1_000),
      null,
    );
  });

  it('counts a silence down in seconds', () => {
    const silence = {
      ...count,
      beats: [],
      beatMs: null,
      tone: null,
      totalMs: 2_500,
    };

    assert.equal(getLeadInCountModel(silence, 0)?.ring, '3');
    assert.equal(getLeadInCountModel(silence, 1_600)?.ring, '1');
    assert.equal(getLeadInCountModel(silence, 1_600)?.barLabel, null);
    assert.equal(
      getLeadInCountModel(silence, 0)?.accessibilityLabel,
      'Intro, music in 3 s',
    );
  });

  it('shows nothing while a punch pre-roll plays before its count', () => {
    const punch = {
      ...count,
      totalMs: count.totalMs + 2_000,
      trackStartMs: 0,
      beats: count.beats.map((beat) => ({
        ...beat,
        atMs: beat.atMs + 2_000,
      })),
    };

    assert.equal(getLeadInCountModel(punch, 1_000), null);
    assert.equal(getLeadInCountModel(punch, 2_000)?.ring, '1');
  });
});

describe('lead-in count line', () => {
  const base = {
    accessibilityLabel: '',
    dots: [],
    isAccent: false,
  };

  it('reads the bar and the beat, with the note while it sounds', () => {
    assert.equal(
      describeLeadInCountLine({
        ...base,
        barLabel: 'Bar 1 of 2',
        note: null,
        ring: '3',
      }),
      'Intro · Bar 1 of 2 · beat 3',
    );
    assert.equal(
      describeLeadInCountLine({
        ...base,
        barLabel: 'Bar 2 of 2',
        note: 'G3',
        ring: '4',
      }),
      'Intro · Bar 2 of 2 · beat 4 · G3',
    );
  });

  it('reads the seconds left of a silence', () => {
    assert.equal(
      describeLeadInCountLine({
        ...base,
        barLabel: null,
        note: null,
        ring: '2',
      }),
      'Intro · music in 2 s',
    );
  });
});
