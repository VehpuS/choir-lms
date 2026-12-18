import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  waitFor,
} from '@testing-library/react-native/pure';

import { hasRenderedText } from '../../../test-support/rendered-text';
import { DEBUG_LOG_COPY } from '../../components/debug-log/debug-log-copy';
import {
  debugLog,
  logDebug,
} from '../../components/debug-log/debug-log-instance';
import { DebugLogSection } from './debug-log-section';

// Specs load the native share module (`debug-log-share.ts`): no download, a
// share sheet instead. Under node there is no share sheet and no clipboard, so
// both report that they could not take the log off the device.

afterEach(() => {
  cleanup();
  debugLog.setRecording(false);
  debugLog.clear();
});

const withEvents = () => {
  debugLog.setRecording(true);
  logDebug('test', 'one');
};

describe('DebugLogSection on native', () => {
  it('offers Share log instead of Download log', () => {
    withEvents();
    const screen = render(<DebugLogSection />);

    assert.ok(screen.getByLabelText(DEBUG_LOG_COPY.share));
    assert.ok(screen.getByLabelText(DEBUG_LOG_COPY.copy));
    assert.equal(screen.queryByLabelText(DEBUG_LOG_COPY.download), null);
  });

  it('says when the share sheet could not open', async () => {
    withEvents();
    const screen = render(<DebugLogSection />);

    fireEvent.press(screen.getByLabelText(DEBUG_LOG_COPY.share));
    await waitFor(() => {
      assert.ok(hasRenderedText(DEBUG_LOG_COPY.shareFailed));
    });
  });

  it('shows the log to select by hand when copying fails', async () => {
    withEvents();
    const screen = render(<DebugLogSection />);

    fireEvent.press(screen.getByLabelText(DEBUG_LOG_COPY.copy));
    await waitFor(() => {
      assert.ok(hasRenderedText(DEBUG_LOG_COPY.copyFailed));
    });

    const field = screen.getByLabelText('Debug log text');

    assert.match(String(field.props.value), /"format": "choirlms-debug-log"/);
  });
});
