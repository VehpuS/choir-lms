import type { PlayableItem } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  cancelActiveLeadIn,
  getActiveLeadIn,
  setActiveLeadIn,
} from '../../../intro/lead-in/active-lead-in.js';
import type { LeadInOutcome } from '../../../intro/lead-in/lead-in-player.js';
import {
  pauseStoppingLeadIn,
  skipLeadInIfActive,
  startLoadedItem,
} from './loaded-item-start.js';

const item = {
  id: 'track:s1',
  kind: 'track',
  source: { id: 's1', name: 'Snow' },
  range: { startMs: 4_000, endMs: 60_000 },
} as unknown as PlayableItem;

const createPlayer = () => {
  const calls: string[] = [];

  return {
    calls,
    player: {
      seekTo: async (seconds: number) => {
        calls.push(`seek ${seconds}`);
      },
      play: async () => {
        calls.push('play');
      },
      pause: async () => {
        calls.push('pause');
      },
    },
  };
};

const holdLeadIn = (calls: string[]) =>
  setActiveLeadIn({
    plan: {} as never,
    startedAtMs: 0,
    entryAtMs: 2_000,
    startSeconds: 1.5,
    playback: {
      outcome: new Promise<LeadInOutcome>(() => undefined),
      skip: () => {
        calls.push('skip');
      },
      cancel: () => {
        calls.push('cancel');
      },
    },
  });

describe('loaded item start', () => {
  afterEach(() => {
    cancelActiveLeadIn();
  });

  it('restores a position without starting an intro or playing', async () => {
    const { calls, player } = createPlayer();

    await startLoadedItem(item, player, {
      initialPositionSeconds: 42,
      shouldPlay: false,
    });
    assert.deepEqual(calls, ['seek 42']);
  });

  it('continues from a position as before (audio reload, marker jump)', async () => {
    const { calls, player } = createPlayer();

    await startLoadedItem(item, player, { initialPositionSeconds: 42 });
    assert.deepEqual(calls, ['seek 42', 'play']);
  });

  it('starts from the item start when the item has no intro', async () => {
    const { calls, player } = createPlayer();

    await startLoadedItem(item, player, { startKind: 'queue-advance' });
    assert.deepEqual(calls, ['seek 4', 'play']);
  });

  it('pauses a lead-in back to its start point', async () => {
    const { calls, player } = createPlayer();

    holdLeadIn(calls);
    await pauseStoppingLeadIn(player);

    assert.deepEqual(calls, ['cancel', 'pause', 'seek 1.5']);
    assert.equal(getActiveLeadIn(), null);
  });

  it('pauses plainly with no lead-in', async () => {
    const { calls, player } = createPlayer();

    await pauseStoppingLeadIn(player);
    assert.deepEqual(calls, ['pause']);
  });

  it('turns Play during a lead-in into Skip', () => {
    const calls: string[] = [];

    assert.equal(skipLeadInIfActive(), false);
    holdLeadIn(calls);
    assert.equal(skipLeadInIfActive(), true);
    assert.deepEqual(calls, ['skip']);
  });
});
