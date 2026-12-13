import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { rankIntroTempoCandidates } from '@org/audio-library-models';
import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import {
  createIntroDraft,
  introDraftReducer,
  type IntroDraftAction,
} from './model';
import { TapTempoPad } from './tap-tempo-pad';
import { TempoSection } from './tempo-section';

afterEach(cleanup);

const CANDIDATES = rankIntroTempoCandidates([
  { beatUnit: 4, beatsPerBar: 4, bpm: 128, source: 'musicxml' },
  { bpm: 128.5, source: 'tap' },
]);

describe('the Intro sheet tempo section', () => {
  it('shows a confident tempo with its chips and sources', () => {
    const actions: IntroDraftAction[] = [];
    const draft = introDraftReducer(createIntroDraft({ intro: undefined }), {
      candidate: { bpm: 128, source: 'musicxml' },
      type: 'tempo-suggested',
    });

    render(
      <TempoSection
        candidates={CANDIDATES}
        dispatch={(a) => actions.push(a)}
        draft={draft}
      />,
    );

    assert.ok(hasRenderedText('Confident'));
    assert.ok(hasRenderedText('Score file (MusicXML): 128 BPM, 4/4'));
    assert.ok(hasRenderedText('Agrees with your taps.'));
    assert.ok(screen.getByLabelText('Score file (MusicXML) tempo in use'));

    fireEvent.press(screen.getByLabelText('Double the tempo'));
    fireEvent.press(screen.getByLabelText('Use the Your taps tempo'));
    fireEvent.press(screen.getByLabelText('Music comes in on a later beat'));

    assert.deepEqual(
      actions.map(({ type }) => type),
      ['tempo-bpm-scaled', 'tempo-candidate-used', 'tempo-pickup-stepped'],
    );
  });

  it('applies a typed tempo when the field is left', () => {
    const actions: IntroDraftAction[] = [];

    render(
      <TempoSection
        candidates={rankIntroTempoCandidates([])}
        dispatch={(a) => actions.push(a)}
        draft={createIntroDraft({ intro: undefined })}
      />,
    );

    const field = screen.getByLabelText('Tempo in BPM');

    fireEvent.changeText(field, '92');
    fireEvent(field, 'blur', { nativeEvent: {}, target: { value: '92' } });

    assert.deepEqual(actions, [{ bpm: 92, type: 'tempo-bpm-typed' }]);
  });

  it('reads a tempo from taps and uses it', () => {
    const used: number[] = [];
    let at = 0;

    render(
      <TapTempoPad
        clock={() => at}
        onUse={(bpm) => {
          used.push(bpm);
        }}
      />,
    );

    for (let tap = 0; tap < 5; tap += 1) {
      fireEvent(screen.getByLabelText('Tap'), 'pressIn');
      at += 500;
    }

    fireEvent.press(screen.getByLabelText('Use 120'));

    assert.deepEqual(used, [120]);
  });
});
