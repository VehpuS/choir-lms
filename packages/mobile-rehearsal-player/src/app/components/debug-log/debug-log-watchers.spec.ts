import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDebugLog, type DebugLogValue } from './debug-log-core';
import {
  CLOCK_EVERY_TICKS,
  DEVICE_POLL_TICKS,
  installDebugLogWatchers,
  LAG_LIMIT_MS,
  SAMPLE_HEARTBEAT_TICKS,
  SAMPLE_INTERVAL_MS,
  type DebugLogScope,
  type ScopeListener,
  type WatchedTarget,
} from './debug-log-watchers';

const setup = () => {
  const clock = { perf: 0 };
  const log = createDebugLog({ now: () => clock.perf, wallNow: () => 0 });
  const listeners = new Map<string, ScopeListener>();
  const timers: Array<{ callback: () => void; cleared: boolean }> = [];
  const state = {
    visibility: 'visible',
    now: 0,
    samples: { audio: { player: 'media element' } } as Record<
      string,
      DebugLogValue
    >,
    devices: [{ kind: 'audioinput', label: 'Phone' }],
    clock: null as Record<string, DebugLogValue> | null,
  };
  const scope: DebugLogScope = {
    on: (target: WatchedTarget, type, listener) => {
      const key = `${target}:${type}`;

      listeners.set(key, listener);

      return () => listeners.delete(key);
    },
    visibilityState: () => state.visibility,
    audioSessionState: () => 'active',
    audioSessionType: () => 'play-and-record',
    now: () => state.now,
    listDevices: async () => state.devices,
    repeat: (callback) => {
      const timer = { callback, cleared: false };

      timers.push(timer);

      return timer;
    },
    stopRepeating: (handle) => {
      (handle as { cleared: boolean }).cleared = true;
    },
  };

  log.setRecording(true);

  const uninstall = installDebugLogWatchers({
    log,
    scope,
    readSamples: () => state.samples,
    readClock: () => state.clock,
  });
  const events = () =>
    log
      .read()
      .entries.filter((entry) => entry.area !== 'log')
      .map((entry) => `${entry.area}:${entry.event}`);
  const tick = (advanceMs = SAMPLE_INTERVAL_MS) => {
    state.now += advanceMs;

    for (const timer of timers.filter((item) => !item.cleared)) {
      timer.callback();
    }
  };

  return { events, listeners, log, scope, state, tick, timers, uninstall };
};
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe('debug log watchers', () => {
  it('logs the page state, the devices and the first sample when installed', async () => {
    const t = setup();

    await settle();

    assert.deepEqual(t.events().sort(), [
      'devices:listed',
      'page:visibility',
      'sample:state',
    ]);
  });

  it('logs errors by file name only, and rejections as text', () => {
    const t = setup();

    t.listeners.get('window:error')?.({
      message: 'boom',
      filename: 'https://example.com/assets/app.js?token=secret',
      lineno: 12,
      colno: 3,
    });
    t.listeners.get('window:unhandledrejection')?.({
      reason: new TypeError('nope'),
    });

    const [error, rejection] = t.log
      .read()
      .entries.filter(
        (entry) => entry.area === 'page' && entry.event !== 'visibility',
      );

    assert.deepEqual(error.data, {
      message: 'boom',
      source: 'app.js',
      line: 12,
      column: 3,
    });
    assert.deepEqual(rejection.data, { reason: 'TypeError: nope' });
  });

  it('logs the page being hidden, shown, frozen and resumed', () => {
    const t = setup();

    t.state.visibility = 'hidden';
    t.listeners.get('document:visibilitychange')?.({});
    t.listeners.get('window:pagehide')?.({ persisted: true });
    t.listeners.get('window:pageshow')?.({ persisted: false });
    t.listeners.get('document:freeze')?.({});
    t.listeners.get('document:resume')?.({});

    const page = t.log
      .read()
      .entries.filter((entry) => entry.area === 'page')
      .slice(1)
      .map((entry) => [entry.event, entry.data]);

    assert.deepEqual(page, [
      ['visibility', { state: 'hidden' }],
      ['pagehide', { persisted: true }],
      ['pageshow', { persisted: false }],
      ['freeze', undefined],
      ['resume', undefined],
    ]);
  });

  it('lists the devices again when they change, and logs the audio session state', async () => {
    const t = setup();

    await settle();
    t.state.devices = [{ kind: 'audioinput', label: 'Earbuds' }];
    t.listeners.get('devices:devicechange')?.({});
    t.listeners.get('audioSession:statechange')?.({});
    await settle();

    const changed = t.log
      .read()
      .entries.find((entry) => entry.event === 'changed');
    const state = t.log
      .read()
      .entries.find((entry) => entry.area === 'audio-session');

    assert.deepEqual(changed?.data, {
      devices: [{ kind: 'audioinput', label: 'Earbuds' }],
    });
    assert.deepEqual(state?.data, { state: 'active', type: 'play-and-record' });
  });

  it('samples each second, writing only a change and a heartbeat', () => {
    const t = setup();
    const samples = () =>
      t.log.read().entries.filter((entry) => entry.area === 'sample').length;

    assert.equal(samples(), 1);

    t.tick();
    t.tick();
    assert.equal(samples(), 1);

    t.state.samples = { audio: { player: 'engine' } };
    t.tick();
    assert.equal(samples(), 2);

    for (let index = 0; index < SAMPLE_HEARTBEAT_TICKS; index += 1) {
      t.tick();
    }

    assert.equal(samples(), 3);
  });

  it('logs a timer that fires late, and not one that is on time', () => {
    const t = setup();

    t.tick();
    t.tick(SAMPLE_INTERVAL_MS + LAG_LIMIT_MS - 1);
    assert.equal(
      t.log.read().entries.some((entry) => entry.event === 'event-loop-lag'),
      false,
    );

    t.tick(SAMPLE_INTERVAL_MS + 2400);

    const lag = t.log
      .read()
      .entries.find((entry) => entry.event === 'event-loop-lag');

    assert.deepEqual(lag?.data, { lagMs: 2400 });
  });

  it('writes the audio clock every few ticks while there is one, and nothing without', () => {
    const t = setup();
    const clocks = () =>
      t.log.read().entries.filter((entry) => entry.area === 'clock').length;

    for (let index = 0; index < CLOCK_EVERY_TICKS * 2; index += 1) {
      t.tick();
    }

    assert.equal(clocks(), 0);

    t.state.clock = { engine: { contextMs: 5000, wallMs: 5000 } };

    for (let index = 0; index < CLOCK_EVERY_TICKS * 2; index += 1) {
      t.tick();
    }

    assert.equal(clocks(), 2);
  });

  it('notices a device change that raised no event, once', async () => {
    const t = setup();

    await settle();
    t.state.devices = [{ kind: 'audiooutput', label: 'Speaker' }];

    for (let index = 0; index < DEVICE_POLL_TICKS * 2; index += 1) {
      t.tick();
      await settle();
    }

    const found = t.log
      .read()
      .entries.filter((entry) => entry.event === 'changed-without-event');

    assert.equal(found.length, 1);
    assert.deepEqual(found[0].data, {
      devices: [{ kind: 'audiooutput', label: 'Speaker' }],
    });
  });

  it('does not report the devices again when they are as they were logged', async () => {
    const t = setup();

    await settle();

    for (let index = 0; index < DEVICE_POLL_TICKS * 2; index += 1) {
      t.tick();
      await settle();
    }

    assert.equal(
      t.log
        .read()
        .entries.some((entry) => entry.event === 'changed-without-event'),
      false,
    );
  });

  it('starts exactly one repeating timer, however many ticks run', () => {
    const t = setup();

    for (let index = 0; index < 20; index += 1) {
      t.tick();
    }

    assert.equal(t.timers.length, 1);
  });

  it('stops listening and sampling when removed', () => {
    const t = setup();

    t.uninstall();

    assert.equal(t.listeners.size, 0);
    assert.ok(t.timers.every((timer) => timer.cleared));
  });
});
