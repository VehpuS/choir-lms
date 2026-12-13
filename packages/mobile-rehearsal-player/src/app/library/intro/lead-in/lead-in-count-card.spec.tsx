import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import { cancelActiveLeadIn, setActiveLeadIn } from './active-lead-in';
import { LeadInCountCard, LeadInCountHost } from './lead-in-count-card';
import type { LeadInOutcome } from './lead-in-player';

afterEach(() => {
  cancelActiveLeadIn();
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

describe('LeadInCountCard', () => {
  it('shows the beat, the bar, the note and Skip intro', () => {
    let skipped = 0;

    render(
      <LeadInCountCard
        model={MODEL}
        onSkip={() => {
          skipped += 1;
        }}
      />,
    );

    assert.ok(hasRenderedText('3'));
    assert.ok(hasRenderedText('Bar 1 of 2'));
    assert.ok(hasRenderedText('G3'));
    assert.ok(screen.getByLabelText(MODEL.accessibilityLabel));

    fireEvent.press(screen.getByLabelText('Skip intro'));
    assert.equal(skipped, 1);
  });
});

describe('LeadInCountHost', () => {
  it('shows the active lead-in’s count until it is stopped', () => {
    render(<LeadInCountHost />);
    assert.equal(screen.queryByLabelText('Skip intro'), null);

    act(() => {
      setActiveLeadIn({
        plan: {
          totalMs: 60_000,
          beatMs: 30_000,
          beats: [
            { atMs: 0, bar: 1, beatInBar: 1, accent: true },
            { atMs: 30_000, bar: 1, beatInBar: 2, accent: false },
          ],
          showVisualCount: true,
          tone: null,
          trackStartMs: 60_000,
          trackOffsetMs: 0,
          trackLeadMs: 0,
        },
        startedAtMs: Date.now(),
        entryAtMs: Date.now() + 60_000,
        startSeconds: 0,
        playback: {
          outcome: new Promise<LeadInOutcome>(() => undefined),
          skip: () => undefined,
          cancel: () => undefined,
        },
      });
    });

    assert.ok(screen.getByLabelText('Intro, bar 1 of 1, beat 1'));
    assert.ok(hasRenderedText('Bar 1 of 1'));

    act(() => {
      cancelActiveLeadIn();
    });

    assert.equal(screen.queryByLabelText('Skip intro'), null);
  });
});
