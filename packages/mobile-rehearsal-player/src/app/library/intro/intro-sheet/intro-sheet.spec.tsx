import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import { LeadInSection } from './lead-in-section';
import {
  createIntroDraft,
  introDraftReducer,
  type IntroDraftAction,
} from './model';
import { StartingNoteSection } from './starting-note-section';

afterEach(cleanup);

const TEMPO = {
  beatUnit: 4,
  beatsPerBar: 4,
  bpm: 139,
  source: 'manual',
} as const;

describe('the Intro sheet sections', () => {
  it('shows a count with its result line and options', () => {
    const actions: IntroDraftAction[] = [];
    const draft = introDraftReducer(
      createIntroDraft({ intro: { tempo: TEMPO } }),
      {
        mode: 'count',
        type: 'mode-changed',
      },
    );

    render(<LeadInSection dispatch={(a) => actions.push(a)} draft={draft} />);

    assert.ok(
      hasRenderedText('8 clicks at 139 BPM, about 3.5 s before the music'),
    );
    assert.ok(screen.getByLabelText('Accent the first beat of each bar'));
    assert.ok(screen.getByLabelText('Show the count on screen'));

    fireEvent.press(screen.getByLabelText('More bars'));
    fireEvent.press(screen.getByLabelText('Silence'));

    assert.deepEqual(actions, [
      { direction: 1, type: 'count-length-stepped' },
      { mode: 'silent', type: 'mode-changed' },
    ]);
  });

  it('shows the starting note with where it came from', () => {
    const draft = introDraftReducer(
      createIntroDraft({
        intro: undefined,
        suggestedTone: { midi: 57, source: 'score' },
      }),
      { type: 'tone-changed', value: true },
    );

    render(
      <StartingNoteSection
        dispatch={() => undefined}
        draft={draft}
        scoreLabel="Alto's first note in the score"
      />,
    );

    assert.ok(hasRenderedText('A3'));
    assert.ok(hasRenderedText("Alto's first note in the score"));
    assert.ok(hasRenderedText('-12 dB'));
  });

  it('picks the starting note on the piano or a semitone at a time', () => {
    const actions: IntroDraftAction[] = [];
    const draft = introDraftReducer(
      createIntroDraft({
        intro: undefined,
        suggestedTone: { midi: 57, source: 'score' },
      }),
      { type: 'tone-changed', value: true },
    );

    render(
      <StartingNoteSection dispatch={(a) => actions.push(a)} draft={draft} />,
    );

    fireEvent.press(screen.getByLabelText('Pick on the piano instead'));
    fireEvent.press(screen.getByLabelText('Starting note a semitone higher'));

    assert.ok(screen.getByLabelText('Hide the piano'));
    assert.deepEqual(actions, [
      { midi: 58, source: 'piano', type: 'tone-note-changed' },
    ]);
  });

  it('takes a typed silence length and applies it when typing is done', () => {
    const actions: IntroDraftAction[] = [];
    const draft = introDraftReducer(createIntroDraft({ intro: undefined }), {
      mode: 'silent',
      type: 'mode-changed',
    });

    render(<LeadInSection dispatch={(a) => actions.push(a)} draft={draft} />);

    const field = screen.getByLabelText('Silence in seconds');

    fireEvent.changeText(field, '1.3');
    fireEvent(field, 'submitEditing', { nativeEvent: { text: '1.3' } });

    assert.deepEqual(actions, [{ seconds: 1.3, type: 'silent-seconds-typed' }]);
  });
});
