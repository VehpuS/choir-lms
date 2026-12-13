import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDebugLog, type DebugLogEntry } from './debug-log-core';
import {
  DEBUG_LOG_ENTRIES_KEY,
  DEBUG_LOG_RECORDING_KEY,
  loadDebugLogState,
  parseStoredDebugLog,
  serializeStoredDebugLog,
  startDebugLogPersistence,
  type DebugLogStorage,
} from './debug-log-storage';

const entry = (index: number, size = 0): DebugLogEntry => ({
  t: index,
  at: index,
  session: 1,
  area: 'a',
  event: `e${index}`,
  ...(size ? { data: { pad: 'x'.repeat(size) } } : {}),
});

const createStorage = (initial: Record<string, string> = {}) => {
  const records = new Map(Object.entries(initial));
  let fail = false;
  const storage: DebugLogStorage = {
    getItem: async (key) => records.get(key) ?? null,
    setItem: async (key, value) => {
      if (fail) {
        throw new Error('full');
      }

      records.set(key, value);
    },
    removeItem: async (key) => {
      records.delete(key);
    },
  };

  return {
    records,
    storage,
    failWrites: () => {
      fail = true;
    },
  };
};

describe('parseStoredDebugLog', () => {
  it('reads what serializeStoredDebugLog wrote', () => {
    const stored = {
      entries: [entry(1), entry(2)],
      sessions: [{ id: 1, startedAt: 5 }],
      dropped: 3,
    };

    assert.deepEqual(
      parseStoredDebugLog(serializeStoredDebugLog(stored)),
      stored,
    );
  });

  it('is null for nothing, damage or an empty log', () => {
    assert.equal(parseStoredDebugLog(null), null);
    assert.equal(parseStoredDebugLog('{not json'), null);
    assert.equal(parseStoredDebugLog('{"entries":[]}'), null);
  });

  it('drops entries that are not events', () => {
    const parsed = parseStoredDebugLog(
      JSON.stringify({ entries: [entry(1), { nope: true }], sessions: [] }),
    );

    assert.equal(parsed?.entries.length, 1);
  });
});

describe('serializeStoredDebugLog', () => {
  it('drops the oldest events to fit the limit and counts them', () => {
    const entries = Array.from({ length: 40 }, (_, index) => entry(index, 100));
    const text = serializeStoredDebugLog(
      { entries, sessions: [], dropped: 0 },
      2000,
    );
    const parsed = JSON.parse(text) as {
      entries: DebugLogEntry[];
      dropped: number;
    };

    assert.ok(text.length <= 2000);
    assert.ok(parsed.entries.length < 40);
    assert.equal(parsed.entries.at(-1)?.event, 'e39');
    assert.equal(parsed.dropped, 40 - parsed.entries.length);
  });
});

describe('loadDebugLogState', () => {
  it('reads the recording switch and the log', async () => {
    const { storage } = createStorage({
      [DEBUG_LOG_RECORDING_KEY]: 'true',
      [DEBUG_LOG_ENTRIES_KEY]: serializeStoredDebugLog({
        entries: [entry(1)],
        sessions: [],
        dropped: 0,
      }),
    });
    const state = await loadDebugLogState(storage);

    assert.equal(state.isRecording, true);
    assert.equal(state.stored?.entries.length, 1);
  });

  it('is off with nothing stored, or when storage throws', async () => {
    assert.deepEqual(await loadDebugLogState(createStorage().storage), {
      isRecording: false,
      stored: null,
    });
    assert.deepEqual(
      await loadDebugLogState({
        getItem: async () => {
          throw new Error('no storage');
        },
        setItem: async () => undefined,
        removeItem: async () => undefined,
      }),
      { isRecording: false, stored: null },
    );
  });
});

describe('startDebugLogPersistence', () => {
  const setup = () => {
    const clock = { perf: 0, wall: 0 };
    const log = createDebugLog({
      now: () => clock.perf,
      wallNow: () => clock.wall,
    });
    const { storage, records, failWrites } = createStorage();
    const timers: Array<{ callback: () => void; cleared: boolean }> = [];
    const persistence = startDebugLogPersistence({
      log,
      storage,
      timers: {
        setTimer: (callback) => {
          const timer = { callback, cleared: false };

          timers.push(timer);

          return timer;
        },
        clearTimer: (handle) => {
          (handle as { cleared: boolean }).cleared = true;
        },
      },
    });

    return { failWrites, log, persistence, records, timers };
  };
  const settle = () => new Promise((resolve) => setImmediate(resolve));

  it('remembers the recording switch at once and the log after a delay, in one write for many events', async () => {
    const t = setup();

    t.log.setRecording(true);
    t.log.record('a', 'one');
    t.log.record('a', 'two');
    await settle();

    assert.equal(t.records.get(DEBUG_LOG_RECORDING_KEY), 'true');
    assert.equal(t.records.has(DEBUG_LOG_ENTRIES_KEY), false);
    assert.equal(t.timers.length, 1);

    t.timers[0].callback();
    await settle();

    const stored = parseStoredDebugLog(
      t.records.get(DEBUG_LOG_ENTRIES_KEY) ?? null,
    );

    assert.deepEqual(
      stored?.entries.map((item) => item.event),
      ['recording-started', 'one', 'two'],
    );
  });

  it('removes the stored log when the log is cleared', async () => {
    const t = setup();

    t.log.setRecording(true);
    t.persistence.flush();
    await settle();
    t.log.clear();
    t.persistence.flush();
    await settle();

    assert.equal(t.records.has(DEBUG_LOG_ENTRIES_KEY), false);
  });

  it('writes at once on flush', async () => {
    const t = setup();

    t.log.setRecording(true);
    t.persistence.flush();
    await settle();

    assert.ok(t.records.has(DEBUG_LOG_ENTRIES_KEY));
    assert.equal(t.timers[0].cleared, true);
  });

  it('carries on when a write fails', async () => {
    const t = setup();

    t.failWrites();
    t.log.setRecording(true);
    t.persistence.flush();
    await settle();

    assert.equal(t.log.read().entries.length, 1);
  });
});
