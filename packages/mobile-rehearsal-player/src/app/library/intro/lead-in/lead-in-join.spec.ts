import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  scheduleLeadInJoin,
  shouldSkipLeadIn,
  type LeadInJoinOptions,
} from './lead-in-join.js';

const createHarness = () => {
  const log: string[] = [];
  const clock = { currentTime: 10 };
  const pending: { run: () => void; at: number; id: number }[] = [];
  let ids = 0;
  let reloaded: () => void = () => undefined;
  const timers = {
    setTimeout: (run: () => void, ms: number) => {
      ids += 1;
      pending.push({ run, at: clock.currentTime + ms / 1_000, id: ids });

      return ids;
    },
    clearTimeout: (handle: unknown) => {
      const index = pending.findIndex(({ id }) => id === handle);

      if (index >= 0) {
        pending.splice(index, 1);
      }
    },
  };
  /** Moves the clock to the next timer (plus any lateness) and runs it. */
  const fireNext = (lateSeconds = 0) => {
    const next = pending.shift();

    assert.ok(next, 'a timer is pending');
    clock.currentTime = next.at + lateSeconds;
    next.run();
  };
  const element = {
    seek: (seconds: number) => void log.push(`seek ${seconds.toFixed(4)}`),
    play: async () => void log.push(`play at ${clock.currentTime.toFixed(4)}`),
    reload: () => {
      log.push('reload');

      return new Promise<void>((resolve) => {
        reloaded = resolve;
      });
    },
  };
  const gate = {
    setValueAtTime: (value: number, time: number) =>
      void log.push(`gate ${value} at ${time}`),
    cancelScheduledValues: (time: number) =>
      void log.push(`gate cancel ${time}`),
  };
  const join = (overrides: Partial<LeadInJoinOptions> = {}) =>
    scheduleLeadInJoin({
      engine: 'chromium',
      clock,
      element,
      gate,
      entryAt: 12,
      trackOffsetSeconds: 30,
      rate: 1,
      timers,
      ...overrides,
    });

  return {
    clock,
    fireNext,
    join,
    log,
    pending,
    finishReload: () => reloaded(),
  };
};

describe('lead-in join', () => {
  it('skips the lead-in on a hidden page or a context that is not running', () => {
    assert.equal(
      shouldSkipLeadIn({ pageHidden: false, contextState: 'running' }),
      false,
    );
    assert.equal(
      shouldSkipLeadIn({ pageHidden: true, contextState: 'running' }),
      true,
    );
    assert.equal(
      shouldSkipLeadIn({ pageHidden: false, contextState: 'interrupted' }),
      true,
    );
  });

  describe('Chromium', () => {
    it('closes the gate now and opens it on the beat', () => {
      const { join, log } = createHarness();

      join();

      assert.deepEqual(log, ['gate cancel 10', 'gate 0 at 10', 'gate 1 at 12']);
    });

    it('starts early, seeked so the start point plays on the beat', async () => {
      const { fireNext, join, log } = createHarness();
      const { started } = join({ rate: 0.5 });

      fireNext();

      // Fires at 11.7: 0.3 s to the beat, less the 25 ms start-up, at half speed.
      assert.deepEqual(log.slice(3), ['seek 29.8625', 'play at 11.7000']);

      const start = await started;

      assert.equal(start?.seekSeconds, 29.8625);
      assert.ok(Math.abs((start?.arrivalTime ?? 0) - 12) < 1e-9);
    });

    it('takes timer lateness out of the seek', () => {
      const { fireNext, join, log } = createHarness();

      join();
      fireNext(0.1);

      assert.deepEqual(log.slice(3), ['seek 29.8250', 'play at 11.8000']);
    });

    it('starts earlier when asked, for the closed loop', () => {
      const { fireNext, join, log } = createHarness();

      join({ earlyStartSeconds: 1.5 });
      fireNext();

      assert.deepEqual(log.slice(3), ['seek 28.5250', 'play at 10.5000']);
    });

    it('starts from the top, later, when the start point is near it', () => {
      const { fireNext, join, log } = createHarness();

      join({ trackOffsetSeconds: 0.1 });
      fireNext();
      fireNext();

      assert.deepEqual(log.slice(3), ['seek 0.0000', 'play at 11.8750']);
    });

    it('reopens the gate and starts nothing when cancelled', async () => {
      const { clock, join, log, pending } = createHarness();
      const { cancel, started } = join();

      clock.currentTime = 11;
      cancel();
      cancel();

      assert.deepEqual(log.slice(3), ['gate cancel 11', 'gate 1 at 11']);
      assert.equal(pending.length, 0);
      assert.equal(await started, null);
    });
  });

  describe('WebKit', () => {
    it('reloads, seeks to the start point, then plays at the beat less its delay', async () => {
      const { finishReload, fireNext, join, log } = createHarness();
      const { started } = join({ engine: 'webkit', gate: null });

      assert.deepEqual(log, ['reload']);
      finishReload();
      await Promise.resolve();
      fireNext();

      assert.deepEqual(log, ['reload', 'seek 30.0000', 'play at 11.9500']);
      assert.deepEqual(await started, { seekSeconds: 30, arrivalTime: 12 });
    });

    it('never gates, even when pitch routed the element', async () => {
      const { join, log } = createHarness();

      join({ engine: 'webkit' });

      assert.deepEqual(log, ['reload']);
    });

    it('plays at once when the reload ends after the planned start', async () => {
      const { clock, finishReload, fireNext, join, log } = createHarness();

      join({ engine: 'webkit', gate: null });
      clock.currentTime = 12.2;
      finishReload();
      await Promise.resolve();
      fireNext();

      assert.deepEqual(log.slice(1), ['seek 30.0000', 'play at 12.2000']);
    });

    it('does nothing after a reload that ends once cancelled', async () => {
      const { finishReload, join, log, pending } = createHarness();
      const { cancel } = join({ engine: 'webkit', gate: null });

      cancel();
      finishReload();
      await Promise.resolve();

      assert.deepEqual(log, ['reload']);
      assert.equal(pending.length, 0);
    });
  });
});
