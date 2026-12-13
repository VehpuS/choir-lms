import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../test-support/rendered-text';
import { DriveTrackSavedFeedbackCard } from './drive-track-saved-feedback-card';
import { createDriveTrackSavedFeedback } from './drive-track-saved-feedback';

const noop = () => undefined;

describe('DriveTrackSavedFeedbackCard', () => {
  afterEach(cleanup);

  it('offers Move… and Open for the saved track, and Dismiss', () => {
    const pressed: string[] = [];

    render(
      <DriveTrackSavedFeedbackCard
        feedback={createDriveTrackSavedFeedback({
          trackId: 'track-1',
          trackName: 'Alto warm-up',
        })}
        onBlur={noop}
        onDismiss={() => pressed.push('dismiss')}
        onFocus={noop}
        onMove={() => pressed.push('move')}
        onOpen={() => pressed.push('open')}
      />,
    );

    assert.ok(hasRenderedText('Saved to library'));
    fireEvent.press(
      screen.getByLabelText('Move Alto warm-up to another folder'),
    );
    fireEvent.press(screen.getByLabelText('Open the folder of Alto warm-up'));
    fireEvent.press(screen.getByLabelText('Dismiss Saved to library'));
    assert.deepEqual(pressed, ['move', 'open', 'dismiss']);
  });
});
