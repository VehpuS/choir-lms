import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';

import {
  act,
  cleanup,
  fireEvent,
  render,
} from '@testing-library/react-native/pure';

import { HoldToRestartButton } from './index';
import {
  HOLD_HINT_MS,
  HOLD_TO_RESTART_MS,
  RESTART_ACCESSIBILITY_LABEL,
  RESTART_HINT_LABEL,
  RESTART_LABEL,
} from './model';

const shows = (screen: ReturnType<typeof render>, text: string) =>
  JSON.stringify(screen.toJSON()).includes(`"${text}"`);

const setup = () => {
  const restarts: number[] = [];
  const screen = render(
    <HoldToRestartButton onRestart={() => restarts.push(1)} />,
  );

  return {
    button: screen.getByLabelText(RESTART_ACCESSIBILITY_LABEL),
    restarts,
    screen,
  };
};

// The fill animation runs on animation frames, which Node lacks; here they
// are timeouts, so the mocked clock drives them too. They stay in place,
// since a stopped animation can still cancel a frame after a test ends.
const FRAME_MS = 16;
const frames = globalThis as unknown as {
  cancelAnimationFrame?: (id: ReturnType<typeof setTimeout>) => void;
  requestAnimationFrame?: (run: (at: number) => void) => unknown;
};

describe('HoldToRestartButton', () => {
  beforeEach(() => {
    mock.timers.enable({ apis: ['setTimeout'] });
    frames.requestAnimationFrame = (run) =>
      setTimeout(() => run(Date.now()), FRAME_MS);
    frames.cancelAnimationFrame = (id) => clearTimeout(id);
  });

  afterEach(() => {
    cleanup();
    mock.timers.reset();
  });

  it('restarts after a half-second hold', () => {
    const { button, restarts } = setup();

    fireEvent(button, 'pressIn');
    act(() => mock.timers.tick(HOLD_TO_RESTART_MS - 1));
    assert.equal(restarts.length, 0);

    act(() => mock.timers.tick(1));
    fireEvent(button, 'pressOut');
    fireEvent.press(button);

    assert.equal(restarts.length, 1);
  });

  it('shows the hint on a quick tap, then goes back to Restart', () => {
    const { button, restarts, screen } = setup();

    fireEvent(button, 'pressIn');
    fireEvent(button, 'pressOut');
    fireEvent.press(button);

    assert.equal(restarts.length, 0);
    assert.ok(shows(screen, RESTART_HINT_LABEL));

    act(() => mock.timers.tick(HOLD_HINT_MS));
    assert.ok(shows(screen, RESTART_LABEL));
  });

  it('restarts at once from a screen reader', () => {
    const { button, restarts } = setup();

    fireEvent(button, 'accessibilityAction', {
      nativeEvent: { actionName: 'activate' },
    });

    assert.equal(restarts.length, 1);
  });
});
