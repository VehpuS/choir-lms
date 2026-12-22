import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import { LeadInCountPill } from './lead-in-count-pill';

afterEach(() => {
  cleanup();
});

const MODEL = {
  ring: '3',
  barLabel: 'Bar 1 of 2',
  dots: [true, true, true, false],
  isAccent: false,
  note: 'G3',
  accessibilityLabel: 'Intro, bar 1 of 2, beat 3, starting note G3',
};

describe('LeadInCountPill', () => {
  it('shows the beat, the note and Skip intro, and skips on a press', () => {
    let skipped = 0;

    render(
      <LeadInCountPill
        model={MODEL}
        onSkip={() => {
          skipped += 1;
        }}
      />,
    );

    assert.ok(hasRenderedText('3'));
    assert.ok(hasRenderedText('G3'));
    assert.ok(screen.getByLabelText(MODEL.accessibilityLabel));

    fireEvent.press(screen.getByLabelText('Skip intro'));
    assert.equal(skipped, 1);
  });
});
