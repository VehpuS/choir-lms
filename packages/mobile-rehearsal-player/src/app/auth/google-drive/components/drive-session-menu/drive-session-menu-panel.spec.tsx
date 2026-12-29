import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';

import {
  TEST_TALL_WINDOW,
  setTestWindowSize,
} from '../../../../../test-support/window-size';
import { DriveSessionMenuPanel } from './drive-session-menu-panel';

const GROUP_LABEL = 'Back up and import';
const BACK_LABEL = 'Back to account menu';
const GROUP_ACTIONS = [
  { kind: 'backup', label: 'Back up library' },
  { kind: 'restore', label: 'Restore from backup' },
  { kind: 'import', label: 'Import shared library' },
];

const noop = () => undefined;

const renderPanel = (
  overrides: Partial<Parameters<typeof DriveSessionMenuPanel>[0]> = {},
) =>
  render(
    <DriveSessionMenuPanel
      canClearAuthorization
      canStartAuthorization
      isBusy={false}
      onClearAuthorization={noop}
      onOpenBundleFlow={noop}
      onOpenOfflineFiles={noop}
      onOpenPrivacy={noop}
      onOpenSettings={noop}
      onStartAuthorization={noop}
      statusCopy={{
        actionLabel: 'Refresh authorization',
        message: '',
        title: 'Google Drive is connected',
        tone: 'ready',
      }}
      {...overrides}
    />,
  );

const isShown = (label: string) => screen.queryByLabelText(label) !== null;

describe('DriveSessionMenuPanel', () => {
  beforeEach(() => {
    setTestWindowSize(TEST_TALL_WINDOW);
  });

  afterEach(() => {
    cleanup();
  });

  it('keeps backup, restore and import behind one button', () => {
    renderPanel();

    assert.ok(isShown(GROUP_LABEL));
    for (const { label } of GROUP_ACTIONS) {
      assert.ok(!isShown(label), `${label} is at the top level`);
    }
  });

  it('shows the three actions in place of the menu, and goes back', () => {
    renderPanel();
    fireEvent.press(screen.getByLabelText(GROUP_LABEL));

    for (const { label } of GROUP_ACTIONS) {
      assert.ok(isShown(label), `${label} is missing`);
    }
    assert.ok(!isShown('Settings'));

    fireEvent.press(screen.getByLabelText(BACK_LABEL));

    assert.ok(isShown(GROUP_LABEL));
    assert.ok(isShown('Settings'));
    assert.ok(!isShown(BACK_LABEL));
  });

  it('starts the flow of the action pressed', () => {
    const started: string[] = [];

    renderPanel({ onOpenBundleFlow: (kind) => started.push(kind) });
    fireEvent.press(screen.getByLabelText(GROUP_LABEL));
    for (const { label } of GROUP_ACTIONS) {
      fireEvent.press(screen.getByLabelText(label));
    }

    assert.deepEqual(
      started,
      GROUP_ACTIONS.map(({ kind }) => kind),
    );
  });

  it('leaves the group out where the library flows are not available', () => {
    renderPanel({ onOpenBundleFlow: undefined });

    assert.ok(!isShown(GROUP_LABEL));
    assert.ok(isShown('Settings'));
  });
});
