import type { ItemIntro } from '@org/audio-library-models';
import { createPunchDraft, type PunchDraft } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import { useState } from 'react';

import { cleanup, fireEvent, render } from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import { PunchLeadInControls } from './punch-lead-in-controls';
import { PUNCH_LEAD_IN_COPY } from './punch-lead-in-model';

const isDisabled = (element: { props: Record<string, unknown> }) =>
  element.props['aria-disabled'] === true || element.props.disabled === true;

const intro: ItemIntro = {
  tempo: { bpm: 120, beatsPerBar: 4, beatUnit: 4, source: 'analysis' },
};
const start: PunchDraft = {
  ...createPunchDraft(),
  inMs: 30_000,
  outMs: 40_000,
  preRollMs: 3_000,
};

const renderControls = (withIntro: ItemIntro | undefined) => {
  const seen: PunchDraft[] = [];
  const Host = () => {
    const [draft, setDraft] = useState(start);

    seen.push(draft);

    return (
      <PunchLeadInControls
        draft={draft}
        intro={withIntro}
        setDraft={setDraft}
      />
    );
  };

  return { screen: render(<Host />), latest: () => seen[seen.length - 1] };
};

describe('PunchLeadInControls', () => {
  afterEach(() => {
    cleanup();
  });

  it('turns the count on, naming the track’s intro as its source', () => {
    const { screen, latest } = renderControls(intro);

    fireEvent(
      screen.getByLabelText(PUNCH_LEAD_IN_COPY.countInLabel),
      'valueChange',
      true,
    );

    assert.equal(latest()?.countIn, true);
    assert.ok(hasRenderedText('At 120 BPM, from the track’s intro.'));
    assert.equal(screen.queryByLabelText(PUNCH_LEAD_IN_COPY.bpmLabel), null);
  });

  it('asks for a tempo when the count is on and the track has none', () => {
    const { screen } = renderControls(undefined);

    fireEvent(
      screen.getByLabelText(PUNCH_LEAD_IN_COPY.countInLabel),
      'valueChange',
      true,
    );

    assert.ok(screen.getByLabelText(PUNCH_LEAD_IN_COPY.bpmLabel));
    assert.ok(hasRenderedText(PUNCH_LEAD_IN_COPY.noTempo));
  });

  it('turns the starting note off when the intro has no note', () => {
    const { screen } = renderControls(intro);

    assert.equal(
      isDisabled(screen.getByLabelText(PUNCH_LEAD_IN_COPY.startingNoteLabel)),
      true,
    );
    assert.ok(hasRenderedText(PUNCH_LEAD_IN_COPY.noNote));
  });
});
