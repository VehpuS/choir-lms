import type { ItemIntro } from '@org/audio-library-models';
import { createPunchDraft, type PunchDraft } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  PUNCH_LEAD_IN_COPY,
  applyTappedBpm,
  applyTypedBpm,
  getPunchLeadInView,
} from './punch-lead-in-model.js';

const intro: ItemIntro = {
  tempo: { bpm: 120, beatsPerBar: 4, beatUnit: 4, source: 'analysis' },
  tone: {
    levelDb: -12,
    midi: 57,
    source: 'piano',
    sustain: { kind: 'first-beat' },
    voice: 'organ',
  },
};
const draft: PunchDraft = {
  ...createPunchDraft(),
  inMs: 30_000,
  outMs: 40_000,
  preRollMs: 3_000,
};

describe('punch lead-in view', () => {
  it('names the track’s intro as the source of the tempo and the note', () => {
    const view = getPunchLeadInView(draft, intro);

    assert.equal(view.countInSource, 'At 120 BPM, from the track’s intro.');
    assert.equal(view.needsTempo, false);
    assert.equal(view.canPlayNote, true);
    assert.match(view.startingNoteSource, /^A3, from the track’s intro\.$/);
    assert.equal(view.addedNote, undefined);
  });

  it('asks for a tempo, and has no note, when the track has no intro', () => {
    const view = getPunchLeadInView(draft, undefined);

    assert.equal(view.countInSource, PUNCH_LEAD_IN_COPY.noTempo);
    assert.equal(view.needsTempo, true);
    assert.equal(view.canPlayNote, false);
    assert.equal(view.startingNoteSource, PUNCH_LEAD_IN_COPY.noNote);
  });

  it('uses a tempo set here when the track has none', () => {
    const view = getPunchLeadInView(applyTypedBpm(draft, '96'), undefined);

    assert.equal(view.countInSource, 'At 96 BPM, set here.');
    assert.equal(view.bpmText, '96');
  });

  it('says why a count plays when “In” is close to the start', () => {
    const near = { ...draft, inMs: 1_000 };

    assert.equal(
      getPunchLeadInView(near, intro).addedNote,
      PUNCH_LEAD_IN_COPY.addedCount,
    );
    assert.equal(
      getPunchLeadInView({ ...near, countIn: true }, intro).addedNote,
      undefined,
    );
    assert.equal(getPunchLeadInView(near, undefined).addedNote, undefined);
  });
});

describe('punch tempo', () => {
  it('takes a typed BPM within the intro’s range, and clears on empty text', () => {
    assert.equal(applyTypedBpm(draft, '96,5').tempo?.bpm, 96.5);
    assert.equal(applyTypedBpm(draft, '900').tempo?.bpm, 300);
    assert.equal(applyTypedBpm(draft, 'fast'), draft);
    assert.equal(
      applyTypedBpm(applyTypedBpm(draft, '96'), ' ').tempo,
      undefined,
    );
  });

  it('marks a tapped tempo as tapped', () => {
    const tapped = applyTappedBpm(draft, 88);

    assert.deepEqual(tapped.tempo, {
      beatUnit: 4,
      beatsPerBar: 4,
      bpm: 88,
      source: 'tap',
    });
  });
});
