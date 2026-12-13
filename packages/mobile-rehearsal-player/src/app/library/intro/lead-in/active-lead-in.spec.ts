import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  cancelActiveLeadIn,
  claimLeadInStart,
  getActiveLeadIn,
  setActiveLeadIn,
  skipActiveLeadIn,
  subscribeActiveLeadIn,
} from './active-lead-in.js';
import type { LeadInOutcome } from './lead-in-player.js';

const createPlayback = () => {
  const calls: string[] = [];
  let settle: (outcome: LeadInOutcome) => void = () => undefined;
  const outcome = new Promise<LeadInOutcome>((resolve) => {
    settle = resolve;
  });

  return {
    calls,
    settle,
    playback: {
      outcome,
      skip: () => {
        calls.push('skip');
        settle('cancelled');
      },
      cancel: () => {
        calls.push('cancel');
        settle('cancelled');
      },
    },
  };
};

const entry = (playback: ReturnType<typeof createPlayback>['playback']) => ({
  plan: {} as never,
  startedAtMs: 0,
  entryAtMs: 2_000,
  startSeconds: 1.5,
  playback,
});

describe('active lead-in', () => {
  it('is held until its outcome settles, telling listeners', async () => {
    const first = createPlayback();
    let changes = 0;
    const unsubscribe = subscribeActiveLeadIn(() => {
      changes += 1;
    });

    setActiveLeadIn(entry(first.playback));
    assert.equal(getActiveLeadIn()?.entryAtMs, 2_000);

    first.settle('joined');
    await first.playback.outcome;
    await Promise.resolve();

    assert.equal(getActiveLeadIn(), null);
    assert.equal(changes, 2);
    unsubscribe();
  });

  it('routes Skip and cancel to the active lead-in', async () => {
    const skipped = createPlayback();

    setActiveLeadIn(entry(skipped.playback));
    skipActiveLeadIn();
    assert.deepEqual(skipped.calls, ['skip']);

    const cancelled = createPlayback();

    setActiveLeadIn(entry(cancelled.playback));
    cancelActiveLeadIn();
    assert.deepEqual(cancelled.calls, ['cancel']);
  });

  it('cancels the previous lead-in when a new one starts', () => {
    const first = createPlayback();
    const second = createPlayback();

    setActiveLeadIn(entry(first.playback));
    setActiveLeadIn(entry(second.playback));

    assert.deepEqual(first.calls, ['cancel']);
    assert.deepEqual(second.calls, []);
    cancelActiveLeadIn();
  });

  it('stops a lead-in that arrives after its item was cancelled', () => {
    const late = createPlayback();
    const claim = claimLeadInStart();

    cancelActiveLeadIn();

    assert.equal(setActiveLeadIn(entry(late.playback), claim), false);
    assert.deepEqual(late.calls, ['cancel']);
    assert.equal(getActiveLeadIn(), null);
  });
});
