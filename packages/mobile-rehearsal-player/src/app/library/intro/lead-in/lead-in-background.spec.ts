import type { LeadInPlan } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  playLeadInInBackground,
  type BackgroundLeadInElement,
} from './lead-in-background.js';

const plan = {
  totalMs: 2_000,
  beatMs: 500,
  beats: [],
  showVisualCount: true,
  tone: null,
  trackStartMs: 2_000,
  trackOffsetMs: 3_000,
  trackLeadMs: 0,
} satisfies LeadInPlan;

const request = { plan, rate: 0.8, trackOffsetSeconds: 3 };

type Listener = (event: { stopImmediatePropagation: () => void }) => void;

/**
 * A media element whose capture listeners run before the others, as at the
 * target in a browser, and stop them when they stop the event.
 */
const createElement = (options: { refusePlay?: boolean } = {}) => {
  const listeners: { type: string; listener: Listener; capture: boolean }[] =
    [];
  const playerSaw: string[] = [];
  const plays: string[] = [];
  let src = 'blob:track';

  const dispatch = (type: string) => {
    let stopped = false;
    const event = {
      stopImmediatePropagation: () => {
        stopped = true;
      },
    };
    const ordered = [
      ...listeners.filter((entry) => entry.type === type && entry.capture),
      ...listeners.filter((entry) => entry.type === type && !entry.capture),
    ];

    for (const entry of ordered) {
      if (stopped) {
        break;
      }

      entry.listener(event);
    }
  };
  const element: BackgroundLeadInElement & { dispatch: typeof dispatch } = {
    get src() {
      return src;
    },
    set src(value: string) {
      src = value;
      dispatch('emptied');
      queueMicrotask(() => {
        dispatch('loadedmetadata');
      });
    },
    currentTime: 0,
    playbackRate: 0.8,
    play: async () => {
      plays.push(src);

      if (options.refusePlay && src !== 'blob:track') {
        throw new Error('NotAllowedError');
      }

      dispatch('playing');
    },
    addEventListener: (type, listener, opts) => {
      listeners.push({ type, listener, capture: opts.capture });
    },
    removeEventListener: (type, listener, opts) => {
      const index = listeners.findIndex(
        (entry) =>
          entry.type === type &&
          entry.listener === listener &&
          entry.capture === opts.capture,
      );

      if (index >= 0) {
        listeners.splice(index, 1);
      }
    },
    dispatch,
  };

  // The track player's own listeners, added without capture.
  for (const type of ['ended', 'pause', 'playing', 'timeupdate']) {
    element.addEventListener(
      type,
      () => {
        playerSaw.push(type);
      },
      { capture: false },
    );
  }

  return { element, playerSaw, plays };
};

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('playLeadInInBackground', () => {
  it('plays the file, then the track from its start point at its speed, hiding the file from the track player', async () => {
    const { element, playerSaw, plays } = createElement();
    const playback = await playLeadInInBackground(request, {
      getElement: () => element,
      fileUrlFor: async () => 'blob:lead-in',
      now: () => 1_000,
    });

    assert.deepEqual(playback.timing, { startedAtMs: 1_000, entryAtMs: 3_000 });
    assert.equal(element.src, 'blob:lead-in');
    assert.equal(element.playbackRate, 1);

    element.dispatch('timeupdate');
    // Shaping applied while the file plays does not change its speed.
    element.playbackRate = 0.8;
    element.dispatch('ratechange');
    assert.equal(element.playbackRate, 1);
    element.dispatch('ended');
    assert.equal(await playback.outcome, 'joined');

    assert.deepEqual(plays, ['blob:lead-in', 'blob:track']);
    assert.equal(element.src, 'blob:track');
    assert.equal(element.currentTime, 3);
    assert.equal(element.playbackRate, 0.8);
    // Only `playing` got through while the file played.
    assert.deepEqual(playerSaw, ['playing', 'playing']);

    element.dispatch('ended');
    assert.deepEqual(playerSaw, ['playing', 'playing', 'ended']);
  });

  it('goes to the track at once on Skip, and leaves it paused on cancel', async () => {
    const skipped = createElement();
    const skipPlayback = await playLeadInInBackground(request, {
      getElement: () => skipped.element,
      fileUrlFor: async () => 'blob:lead-in',
    });

    skipPlayback.skip();
    assert.equal(await skipPlayback.outcome, 'joined');
    assert.deepEqual(skipped.plays, ['blob:lead-in', 'blob:track']);

    const cancelled = createElement();
    const cancelPlayback = await playLeadInInBackground(request, {
      getElement: () => cancelled.element,
      fileUrlFor: async () => 'blob:lead-in',
    });

    cancelPlayback.cancel();
    assert.equal(await cancelPlayback.outcome, 'cancelled');
    assert.equal(cancelled.element.src, 'blob:track');
    assert.equal(cancelled.element.currentTime, 3);
    assert.deepEqual(cancelled.plays, ['blob:lead-in']);
  });

  it('skips when the track is not a downloaded file, no file can be made, or the file will not play', async () => {
    const streamed = createElement();

    streamed.element.src = 'https://example.test/track';
    await settle();
    assert.equal(
      await (
        await playLeadInInBackground(request, {
          getElement: () => streamed.element,
          fileUrlFor: async () => 'blob:lead-in',
        })
      ).outcome,
      'skipped',
    );

    const noFile = createElement();
    const noFilePlayback = await playLeadInInBackground(request, {
      getElement: () => noFile.element,
      fileUrlFor: async () => null,
    });

    assert.equal(await noFilePlayback.outcome, 'skipped');
    assert.equal(noFilePlayback.timing, undefined);

    const refused = createElement({ refusePlay: true });
    const refusedPlayback = await playLeadInInBackground(request, {
      getElement: () => refused.element,
      fileUrlFor: async () => 'blob:lead-in',
    });

    assert.equal(await refusedPlayback.outcome, 'skipped');
    assert.equal(refused.element.src, 'blob:track');
    assert.equal(refused.element.currentTime, 3);
  });
});
