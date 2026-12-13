import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';
import { Text } from 'react-native';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import type { IntroAnalysisOutcome } from '../analysis/intro-audio-analysis';
import type { IntroAnalysisStage } from '../analysis/intro-analysis-job';
import {
  type StartAudioCheck,
  useIntroAnalysis,
} from '../analysis/use-intro-analysis';
import { AudioCheckRow, describeAudioCheck } from './audio-check-row';

afterEach(cleanup);

const FOUND = {
  analysis: { bpm: 120, confidence: 0.9, firstBeatMs: 1250, startMs: 1000 },
  kind: 'found',
} as const;

/** A check the test finishes by hand. */
const manualCheck = () => {
  const started: {
    fromMs: number;
    onStage: (stage: IntroAnalysisStage) => void;
  }[] = [];
  let finish: (outcome: IntroAnalysisOutcome) => void = () => undefined;
  let cancelled = 0;
  const start: StartAudioCheck = ({ fromMs, onStage }) => {
    started.push({ fromMs, onStage });
    const result = new Promise<IntroAnalysisOutcome>((resolve) => {
      finish = resolve;
    });

    return {
      cancel: () => {
        cancelled += 1;
        finish({ kind: 'cancelled' });
      },
      result,
    };
  };

  return {
    cancelled: () => cancelled,
    finish: (outcome: IntroAnalysisOutcome) => finish(outcome),
    start,
    started,
  };
};

const Harness = ({ start }: { start: StartAudioCheck }) => {
  const check = useIntroAnalysis(start, 1000);

  return (
    <>
      <Text>{check.state.status}</Text>
      <AudioCheckRow
        fromMs={1000}
        onRun={() => check.run(1000)}
        onStop={check.stop}
        state={check.state}
      />
    </>
  );
};

describe('the audio check row', () => {
  it('starts once when the sheet opens and shows each stage', async () => {
    const check = manualCheck();
    const view = render(<Harness start={check.start} />);

    view.rerender(<Harness start={{ ...check }.start} />);
    assert.equal(check.started.length, 1);
    assert.equal(check.started[0]?.fromMs, 1000);
    assert.ok(hasRenderedText('Checking the audio'));
    assert.ok(
      hasRenderedText('Getting the track in the 30 s after the start point…'),
    );

    act(() => {
      check.started[0]?.onStage('listening');
    });
    assert.ok(
      hasRenderedText('Finding the beat in the 30 s after the start point…'),
    );

    await act(async () => {
      check.finish(FOUND);
    });
    assert.ok(hasRenderedText('done'));
    assert.equal(hasRenderedText('Checking the audio'), false);
  });

  it('stops, and can be run again', async () => {
    const check = manualCheck();

    render(<Harness start={check.start} />);
    await act(async () => {
      fireEvent.press(screen.getByLabelText('Stop the audio check'));
    });

    assert.equal(check.cancelled(), 1);
    assert.ok(hasRenderedText('idle'));

    fireEvent.press(screen.getByLabelText('Check the audio'));
    assert.equal(check.started.length, 2);
  });

  it('says when it found no beat, failed, or the start point moved', () => {
    assert.deepEqual(
      describeAudioCheck({ outcome: { kind: 'none' }, status: 'done' }, 0),
      {
        action: 'Check again',
        line: 'The audio check found no clear beat, so tapping the tempo will work better.',
      },
    );
    assert.equal(
      describeAudioCheck(
        {
          outcome: {
            ...FOUND,
            analysis: { ...FOUND.analysis, confidence: 0.3 },
          },
          status: 'done',
        },
        1000,
      )?.action,
      'Check again',
    );
    assert.deepEqual(
      describeAudioCheck({ outcome: { kind: 'failed' }, status: 'done' }, 0),
      { action: 'Try again', line: 'The audio could not be checked.' },
    );
    assert.equal(
      describeAudioCheck({ outcome: FOUND, status: 'done' }, 1000),
      null,
    );
    assert.equal(
      describeAudioCheck({ outcome: FOUND, status: 'done' }, 2000)?.line,
      'The audio check listened from 1.000 s. The start point has moved since.',
    );
  });
});
