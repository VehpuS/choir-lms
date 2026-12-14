import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../../test-support/rendered-text';
import type { SaveQueueSnapshot } from './save-queue-types';
import {
  HIDE_SAVE_LABEL,
  KEEP_SCREEN_ON_LABEL,
  PAUSE_SAVE_LABEL,
  RESUME_SAVE_LABEL,
  SAVE_PROGRESS_BAR_LABEL,
  SAVE_PROGRESS_TITLE,
  SaveProgressView,
  STOP_SAVE_LABEL,
} from './save-progress-view';

const MB = 1024 * 1024;

const running: SaveQueueSnapshot = {
  bytes: { done: 10 * MB, total: 40 * MB, unknownSizeFiles: 0 },
  bytesPerSecond: 2 * MB,
  current: ['Alto.mp3'],
  failures: [{ driveFileId: 'x', name: 'Gone.mp3', reason: 'not-found' }],
  files: { downloading: 1, failed: 1, kept: 3, scoresSkipped: 0, total: 10 },
  scoresSkippedFileIds: [],
  secondsLeft: 900,
  startedAt: 0,
  status: 'running',
};

describe('the offline save progress view', () => {
  afterEach(cleanup);

  it('shows how far the save has got', () => {
    render(<SaveProgressView onStop={() => undefined} snapshot={running} />);

    assert.ok(hasRenderedText(SAVE_PROGRESS_TITLE));
    assert.ok(hasRenderedText('4 of 10 files · 10 MB of 40 MB'));
    assert.ok(hasRenderedText('About 15 min left · 2.0 MB/s'));
    assert.ok(hasRenderedText('Now: Alto.mp3'));
    assert.ok(hasRenderedText('1 failed'));
  });

  it('gives the bar its value for screen readers', () => {
    render(<SaveProgressView onStop={() => undefined} snapshot={running} />);

    const bar = screen.getByLabelText(SAVE_PROGRESS_BAR_LABEL);

    assert.equal(bar.props['aria-valuenow'], 25);
    assert.equal(bar.props['aria-valuetext'], '25 percent, 4 of 10 files');
  });

  it('stops the save on Stop', () => {
    let stops = 0;

    render(
      <SaveProgressView
        onStop={() => {
          stops += 1;
        }}
        snapshot={running}
      />,
    );
    fireEvent.press(screen.getByLabelText(STOP_SAVE_LABEL));

    assert.equal(stops, 1);
  });

  it('says why a paused save waits and still offers Stop', () => {
    let stops = 0;

    render(
      <SaveProgressView
        onStop={() => {
          stops += 1;
        }}
        snapshot={{
          ...running,
          bytesPerSecond: undefined,
          pauseReason: 'offline',
          secondsLeft: undefined,
          status: 'paused',
        }}
      />,
    );

    assert.ok(
      hasRenderedText(
        "Paused: no connection. It goes on when you're back online.",
      ),
    );
    fireEvent.press(screen.getByLabelText(STOP_SAVE_LABEL));
    assert.equal(stops, 1);
  });

  it('hides the view and changes the keep-screen-on choice', () => {
    const calls: string[] = [];

    render(
      <SaveProgressView
        keepScreenOn={{
          onChange: (isOn) => {
            calls.push(`screen ${isOn}`);
          },
          value: true,
        }}
        onHide={() => {
          calls.push('hide');
        }}
        onStop={() => undefined}
        snapshot={running}
      />,
    );
    fireEvent.press(screen.getByLabelText(HIDE_SAVE_LABEL));
    fireEvent(
      screen.getByLabelText(KEEP_SCREEN_ON_LABEL),
      'valueChange',
      false,
    );

    assert.deepEqual(calls, ['hide', 'screen false']);
  });

  it('offers Pause while running and Resume while held', () => {
    const presses: string[] = [];
    const view = (snapshot: SaveQueueSnapshot) => (
      <SaveProgressView
        onPause={() => presses.push('pause')}
        onResume={() => presses.push('resume')}
        onStop={() => undefined}
        snapshot={snapshot}
      />
    );

    render(view(running));
    fireEvent.press(screen.getByLabelText(PAUSE_SAVE_LABEL));
    screen.rerender(
      view({ ...running, pauseReason: 'user', status: 'paused' }),
    );
    assert.equal(screen.queryByLabelText(PAUSE_SAVE_LABEL), null);
    fireEvent.press(screen.getByLabelText(RESUME_SAVE_LABEL));
    assert.deepEqual(presses, ['pause', 'resume']);
  });
});
