import type { LeadInPlan } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createFakeAudioContext } from '../../piano/fake-audio-context.js';
import { createOrganVoice } from '../../piano/organ-voice.js';
import type { LeadInJoinEngine } from './lead-in-join.js';
import {
  createLeadInPlayer,
  type LeadInPlayerDependencies,
} from './lead-in-player.js';

const plan = (totalMs: number): LeadInPlan => ({
  totalMs,
  beatMs: 500,
  beats: [{ atMs: 0, beatInBar: 1, bar: 1, accent: true }],
  showVisualCount: true,
  tone: null,
  trackStartMs: totalMs,
  trackOffsetMs: 0,
  trackLeadMs: 0,
});

const createHarness = (
  options: {
    engine?: LeadInJoinEngine;
    hidden?: boolean;
    playInBackground?: LeadInPlayerDependencies['playInBackground'];
    state?: string;
  } = {},
) => {
  const context = Object.assign(createFakeAudioContext(), {
    state: options.state ?? 'running',
    createMediaElementSource: () => ({
      connect: () => undefined,
      disconnect: () => undefined,
    }),
  });
  const pending: { run: () => void; at: number }[] = [];
  const timers = {
    setTimeout: (run: () => void, ms: number) => {
      const entry = { run, at: context.currentTime + ms / 1_000 };

      pending.push(entry);

      return entry;
    },
    clearTimeout: (handle: unknown) => {
      const index = pending.indexOf(handle as (typeof pending)[number]);

      if (index >= 0) {
        pending.splice(index, 1);
      }
    },
  };
  /** Runs timers in time order until `until` (context seconds). */
  const runUntil = async (until: number) => {
    for (;;) {
      await new Promise((resolve) => setImmediate(resolve));
      pending.sort((a, b) => a.at - b.at);

      const next = pending[0];

      if (!next || next.at > until) {
        break;
      }

      pending.shift();
      context.currentTime = Math.max(context.currentTime, next.at);
      next.run();
    }

    context.currentTime = Math.max(context.currentTime, until);
  };
  const log: string[] = [];
  const element = {
    currentTime: 0,
    playbackRate: 1,
    paused: true,
    readyState: 4,
    src: 'blob:track',
    play: async () => {
      element.paused = false;
      log.push(
        `play at ${context.currentTime.toFixed(3)} from ${element.currentTime.toFixed(3)}`,
      );
    },
    load: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  };
  const routes: object[] = [];
  const graph = {
    getContext: () => context,
    peekContext: () => context,
    routeOf: () => null,
    routeElement: (routed: object) => {
      routes.push(routed);

      return {
        source: {},
        dry: context.createGain(),
        output: context.createGain(),
      };
    },
  };
  const player = createLeadInPlayer({
    getGraph: () => graph as never,
    getElement: () => element,
    getEngine: () => options.engine ?? 'chromium',
    isPageHidden: () => options.hidden ?? false,
    voiceFor: (audio) => createOrganVoice(audio),
    createTap: async () => null,
    loadReference: async () => {
      throw new Error('not in tests');
    },
    playInBackground: options.playInBackground,
    timers,
    now: () => 50_000,
  });

  return { context, element, log, player, routes, runUntil };
};

describe('lead-in player', () => {
  it('skips on a hidden page, leaving the track to the caller', async () => {
    const { log, player, routes } = createHarness({ hidden: true });
    const playback = await player.play({
      plan: plan(2_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });

    assert.equal(await playback.outcome, 'skipped');
    assert.equal(playback.timing, undefined);
    assert.deepEqual(log, []);
    assert.deepEqual(routes, []);
  });

  it('hands a hidden page to the background player when there is one', async () => {
    const asked: number[] = [];
    const background = {
      outcome: Promise.resolve('joined' as const),
      skip: () => undefined,
      cancel: () => undefined,
      timing: { startedAtMs: 1, entryAtMs: 2_001 },
    };
    const { player, routes } = createHarness({
      hidden: true,
      playInBackground: async (request) => {
        asked.push(request.trackOffsetSeconds);
        return background;
      },
    });
    const playback = await player.play({
      plan: plan(2_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });

    assert.equal(playback, background);
    assert.deepEqual(asked, [30]);
    assert.deepEqual(routes, []);
  });

  it('skips when the context is not running', async () => {
    const { player } = createHarness({ state: 'interrupted' });
    const playback = await player.play({
      plan: plan(2_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });

    assert.equal(await playback.outcome, 'skipped');
  });

  it('in Chromium, routes the element and starts it early, on the beat', async () => {
    const { log, player, routes, runUntil } = createHarness();
    const playback = await player.play({
      plan: plan(1_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });

    // The count shows from the first click to the music's entry.
    assert.deepEqual(playback.timing, {
      startedAtMs: 50_100,
      entryAtMs: 51_100,
    });

    await runUntil(2);

    assert.equal(routes.length, 1);
    // Entry at 1.1 s; the early start fires at 0.8 s, 275 ms of audio ahead.
    assert.deepEqual(log, ['play at 0.800 from 29.725']);
    assert.equal(await playback.outcome, 'joined');
  });

  it('in WebKit, leaves the element unrouted and plays at the beat less its delay', async () => {
    const { log, player, routes, runUntil } = createHarness({
      engine: 'webkit',
    });
    const playback = await player.play({
      plan: plan(1_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });

    await runUntil(2);

    assert.deepEqual(routes, []);
    assert.deepEqual(log, ['play at 1.050 from 30.000']);
    assert.equal(await playback.outcome, 'joined');
  });

  it('starts a punch pre-roll’s track under the count, before the music’s entry', async () => {
    const { log, player, runUntil } = createHarness({ engine: 'webkit' });
    const playback = await player.play({
      // A 3 s lead-in whose last 2 s play the track's own pre-roll.
      plan: { ...plan(3_000), trackStartMs: 1_000, trackLeadMs: 2_000 },
      trackOffsetSeconds: 28,
      rate: 1,
    });

    // The count still runs to the music's entry, where `In` is.
    assert.deepEqual(playback.timing, {
      startedAtMs: 50_100,
      entryAtMs: 53_100,
    });

    await runUntil(4);

    assert.deepEqual(log, ['play at 1.050 from 28.000']);
  });

  it('on Skip, starts the track from its start point at once', async () => {
    const { context, element, log, player, runUntil } = createHarness({
      engine: 'webkit',
    });
    const playback = await player.play({
      plan: plan(2_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });

    await runUntil(0.5);
    playback.skip();
    playback.skip();
    await runUntil(3);

    assert.equal(context.currentTime, 3);
    assert.deepEqual(log, ['play at 0.500 from 30.000']);
    assert.equal(element.currentTime, 30);
    assert.equal(await playback.outcome, 'cancelled');
  });

  it('keeps counting through the early start, until the track itself starts', async () => {
    const { element, log, player, runUntil } = createHarness();
    const playback = await player.play({
      plan: plan(2_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });
    let settled: string | null = null;

    void playback.outcome.then((value) => {
      settled = value;
    });

    // Entry at 2.1 s. The element starts 1.5 s early for the closed loop,
    // which has no tap here and so never runs, as on a busy device.
    await runUntil(1.5);

    assert.deepEqual(log, ['play at 0.600 from 28.525']);
    assert.equal(settled, null);

    // `Skip` still works there, back to the start point.
    playback.skip();
    await runUntil(3);

    assert.equal(element.currentTime, 30);
    assert.equal(await playback.outcome, 'cancelled');
  });

  it('joins once the track itself starts', async () => {
    const { player, runUntil } = createHarness();
    const playback = await player.play({
      plan: plan(2_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });
    let settled: string | null = null;

    void playback.outcome.then((value) => {
      settled = value;
    });

    await runUntil(2.05);
    assert.equal(settled, null);
    await runUntil(2.2);
    assert.equal(settled, 'joined');
  });

  it('on cancel, starts nothing', async () => {
    const { log, player, runUntil } = createHarness();
    const playback = await player.play({
      plan: plan(2_000),
      trackOffsetSeconds: 30,
      rate: 1,
    });

    playback.cancel();
    await runUntil(3);

    assert.deepEqual(log, []);
    assert.equal(await playback.outcome, 'cancelled');
  });
});
