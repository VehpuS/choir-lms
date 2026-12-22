import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { IntroTempo, ItemIntro } from '@org/audio-library-models';

import {
  createIntroDraft,
  hasUnsavedIntroEdits,
  introDraftReducer,
  introFromDraft,
  introUsesTempo,
  parseTypedSeconds,
  type IntroDraft,
  type IntroDraftAction,
  type IntroSuggestionAction,
} from './model';
import { describeIntroLeadIn } from './lead-in-summary';

const TEMPO: IntroTempo = {
  beatUnit: 4,
  beatsPerBar: 4,
  bpm: 139,
  source: 'manual',
};

const apply = (
  draft: IntroDraft,
  ...actions: (IntroDraftAction | IntroSuggestionAction)[]
) => {
  return actions.reduce(introDraftReducer, draft);
};

describe('the Intro sheet draft', () => {
  it('starts with nothing on and the defaults ready for an item without an intro', () => {
    const draft = createIntroDraft({ intro: undefined });

    assert.equal(draft.mode, 'off');
    assert.equal(draft.toneOn, false);
    assert.equal(draft.countUnit, 'bars');
    assert.equal(draft.countLength, 2);
    assert.equal(draft.tone.midi, 60);
    assert.equal(draft.tone.levelDb, -12);
    assert.equal(introFromDraft(draft), undefined);
  });

  it('offers a suggested starting note when the item has none', () => {
    const draft = createIntroDraft({
      intro: undefined,
      suggestedTone: { midi: 57, source: 'score' },
    });

    assert.equal(draft.tone.midi, 57);
    assert.equal(draft.tone.source, 'score');
  });

  it('round-trips a saved intro without reporting unsaved edits', () => {
    const intro: ItemIntro = {
      leadIn: {
        accentDownbeat: false,
        kind: 'count',
        length: 6,
        showVisualCount: true,
        unit: 'beats',
      },
      tempo: TEMPO,
      tone: {
        levelDb: -18,
        midi: 64,
        source: 'piano',
        sustain: { beats: 3, kind: 'into-music' },
        voice: 'piano',
      },
      trimStartMs: 1160,
    };
    const draft = createIntroDraft({ intro });

    assert.deepEqual(introFromDraft(draft), intro);
    assert.equal(hasUnsavedIntroEdits(draft, intro), false);
    assert.equal(
      hasUnsavedIntroEdits(
        apply(draft, { type: 'accent-changed', value: true }),
        intro,
      ),
      true,
    );
  });

  it('keeps the count within its limits and converts it between bars and beats', () => {
    const draft = createIntroDraft({ intro: { tempo: TEMPO } });
    const beats = apply(
      draft,
      { mode: 'count', type: 'mode-changed' },
      { type: 'count-unit-changed', unit: 'beats' },
    );

    assert.equal(beats.countLength, 8);
    assert.equal(
      apply(beats, { direction: -1, type: 'count-length-stepped' }).countLength,
      7,
    );
    assert.equal(
      apply(
        beats,
        { direction: -1, type: 'count-length-stepped' },
        { type: 'count-unit-changed', unit: 'bars' },
      ).countLength,
      2,
    );

    const oneBar = apply(draft, {
      direction: -1,
      type: 'count-length-stepped',
    });

    assert.equal(
      apply(oneBar, { direction: -1, type: 'count-length-stepped' })
        .countLength,
      1,
    );
  });

  it('steps silence by half a second within its range', () => {
    const draft = apply(createIntroDraft({ intro: undefined }), {
      mode: 'silent',
      type: 'mode-changed',
    });

    assert.equal(
      apply(draft, { direction: 1, type: 'silent-seconds-stepped' })
        .silentSeconds,
      2.5,
    );
    assert.deepEqual(introFromDraft(draft), {
      leadIn: { kind: 'silent', seconds: 2 },
    });

    const shortest = apply(
      draft,
      ...Array.from({ length: 10 }, () => ({
        direction: -1 as const,
        type: 'silent-seconds-stepped' as const,
      })),
    );

    assert.equal(shortest.silentSeconds, 0.5);
  });

  it('takes a typed silence to a tenth of a second, within its range', () => {
    const draft = apply(createIntroDraft({ intro: undefined }), {
      mode: 'silent',
      type: 'mode-changed',
    });
    const typed = (seconds: number) =>
      apply(draft, { seconds, type: 'silent-seconds-typed' }).silentSeconds;

    assert.equal(typed(1.25), 1.3);
    assert.equal(typed(0.1), 0.5);
    assert.equal(typed(45), 30);
    assert.equal(parseTypedSeconds('1,5 s'), 1.5);
    assert.equal(parseTypedSeconds('0.8'), 0.8);
    assert.equal(parseTypedSeconds(''), null);
    assert.equal(parseTypedSeconds('soon'), null);
  });

  it('uses the tempo for a count or a starting note that lasts beats', () => {
    const empty = createIntroDraft({ intro: undefined });
    const silent = apply(empty, { mode: 'silent', type: 'mode-changed' });
    const withNote = (kind: 'first-beat' | 'until-music' | 'into-music') =>
      apply(
        silent,
        { type: 'tone-changed', value: true },
        { kind, type: 'tone-sustain-changed' },
      );

    assert.equal(
      introUsesTempo(apply(empty, { mode: 'count', type: 'mode-changed' })),
      true,
    );
    assert.equal(introUsesTempo(silent), false);
    assert.equal(introUsesTempo(withNote('until-music')), false);
    assert.equal(introUsesTempo(withNote('first-beat')), true);
    assert.equal(introUsesTempo(withNote('into-music')), true);
  });

  it('edits the starting note and keeps its values while the section is off', () => {
    const draft = apply(
      createIntroDraft({ intro: undefined }),
      { type: 'tone-changed', value: true },
      { kind: 'into-music', type: 'tone-sustain-changed' },
      { direction: 1, type: 'tone-into-beats-stepped' },
      { type: 'tone-voice-changed', voice: 'piano' },
      { levelDb: -55, type: 'tone-level-changed' },
      { midi: 62, source: 'piano', type: 'tone-note-changed' },
    );

    assert.deepEqual(introFromDraft(draft)?.tone, {
      levelDb: -40,
      midi: 62,
      source: 'piano',
      sustain: { beats: 3, kind: 'into-music' },
      voice: 'piano',
    });

    const off = apply(draft, { type: 'tone-changed', value: false });

    assert.equal(introFromDraft(off), undefined);
    assert.equal(
      apply(off, { type: 'tone-changed', value: true }).tone.midi,
      62,
    );
  });

  it('states what the lead-in does', () => {
    const draft = createIntroDraft({ intro: { tempo: TEMPO } });

    assert.equal(describeIntroLeadIn(draft), null);
    assert.equal(
      describeIntroLeadIn(
        apply(draft, { mode: 'count', type: 'mode-changed' }),
      ),
      '8 clicks at 139 BPM, about 3.5 s before the music',
    );
    assert.equal(
      describeIntroLeadIn(
        apply(draft, { mode: 'silent', type: 'mode-changed' }),
      ),
      '2 s of silence before the music',
    );
    assert.equal(
      describeIntroLeadIn(
        apply(createIntroDraft({ intro: undefined }), {
          mode: 'count',
          type: 'mode-changed',
        }),
      ),
      'Set the tempo below to time the count.',
    );
  });

  it('takes a score note that arrives after it opens, until the note is edited', () => {
    const suggestion = { midi: 57, source: 'score' as const };
    const fresh = apply(createIntroDraft({ intro: undefined }), {
      suggestion,
      type: 'tone-suggested',
    });

    assert.equal(fresh.tone.midi, 57);
    assert.equal(fresh.tone.source, 'score');

    const edited = apply(
      createIntroDraft({ intro: undefined }),
      { type: 'tone-voice-changed', voice: 'piano' },
      { suggestion, type: 'tone-suggested' },
    );

    assert.equal(edited.tone.midi, 60);

    const saved = apply(
      createIntroDraft({
        intro: {
          tone: {
            levelDb: -12,
            midi: 64,
            source: 'piano',
            sustain: { kind: 'first-beat' },
            voice: 'organ',
          },
        },
      }),
      { suggestion, type: 'tone-suggested' },
    );

    assert.equal(saved.tone.midi, 64);
  });

  it('fills a tempo from the score without counting it as an edit', () => {
    const candidate = { bpm: 128, source: 'musicxml' as const };
    const suggested = apply(createIntroDraft({ intro: undefined }), {
      candidate,
      type: 'tempo-suggested',
    });

    assert.equal(suggested.tempo?.bpm, 128);
    assert.equal(hasUnsavedIntroEdits(suggested, undefined), false);

    const typed = apply(
      createIntroDraft({ intro: undefined }),
      { bpm: 90, type: 'tempo-bpm-typed' },
      { candidate, type: 'tempo-suggested' },
    );

    assert.equal(typed.tempo?.bpm, 90);
    assert.equal(hasUnsavedIntroEdits(typed, undefined), true);
    assert.equal(
      apply(createIntroDraft({ intro: { tempo: TEMPO } }), {
        candidate,
        type: 'tempo-suggested',
      }).tempo?.bpm,
      139,
    );
  });
});
