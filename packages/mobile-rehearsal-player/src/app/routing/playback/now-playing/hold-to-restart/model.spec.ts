import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createHoldToRestart, HOLD_TO_RESTART_MS } from './model';
import type { HoldTimers } from './model';

const fakeTimers = () => {
  let next = 1;
  const running = new Map<number, { ms: number; run: () => void }>();
  const timers = {
    clear: (id) => {
      running.delete(id as unknown as number);
    },
    start: (run, ms) => {
      const id = next;
      next += 1;
      running.set(id, { ms, run });
      return id as unknown as ReturnType<typeof setTimeout>;
    },
  } satisfies HoldTimers;

  return {
    fire: () => {
      const entries = [...running.entries()];
      running.clear();
      entries.forEach(([, timer]) => timer.run());
    },
    running,
    timers,
  };
};

const setup = () => {
  const clock = fakeTimers();
  const calls: string[] = [];
  const hold = createHoldToRestart({
    onRestart: () => calls.push('restart'),
    onShortTap: () => calls.push('hint'),
    timers: clock.timers,
  });

  return { calls, clock, hold };
};

describe('hold to restart', () => {
  it('waits half a second', () => {
    const { clock, hold } = setup();

    hold.press();

    assert.deepEqual(
      [...clock.running.values()].map((timer) => timer.ms),
      [HOLD_TO_RESTART_MS],
    );
    assert.equal(HOLD_TO_RESTART_MS, 500);
  });

  it('restarts once the hold is done, and the click after it does nothing more', () => {
    const { calls, clock, hold } = setup();

    hold.press();
    clock.fire();
    hold.release();
    hold.click();

    assert.deepEqual(calls, ['restart']);
  });

  it('shows the hint on a short tap and does not restart', () => {
    const { calls, clock, hold } = setup();

    hold.press();
    hold.release();
    hold.click();

    assert.deepEqual(calls, ['hint']);
    assert.equal(clock.running.size, 0);
  });

  it('restarts at once on a click with no press, as from a screen reader', () => {
    const { calls, hold } = setup();

    hold.click();

    assert.deepEqual(calls, ['restart']);
  });

  it('does nothing when the press is taken over', () => {
    const { calls, clock, hold } = setup();

    hold.press();
    hold.cancel();
    clock.fire();

    assert.deepEqual(calls, []);
    assert.equal(clock.running.size, 0);
  });

  it('stops a pending hold when disposed', () => {
    const { calls, clock, hold } = setup();

    hold.press();
    hold.dispose();

    assert.equal(clock.running.size, 0);
    assert.deepEqual(calls, []);
  });
});
