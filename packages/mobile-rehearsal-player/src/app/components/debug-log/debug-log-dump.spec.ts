import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  collectDebugLogHeader,
  readDebugLogSamples,
  registerDebugLogHeader,
  registerDebugLogSampler,
} from './debug-log-header';
import {
  buildDebugLogDump,
  fitDebugLogDump,
  serializeDebugLogDump,
} from './debug-log-dump';

const unregister: Array<() => void> = [];

afterEach(() => {
  unregister.splice(0).forEach((remove) => remove());
});

describe('debug log header', () => {
  it('asks every registered source, waiting for the ones that answer later', async () => {
    unregister.push(
      registerDebugLogHeader('audio', () => ({ rate: 48_000 })),
      registerDebugLogHeader('devices', async () => ['phone']),
    );

    assert.deepEqual(await collectDebugLogHeader(), {
      audio: { rate: 48_000 },
      devices: ['phone'],
    });
  });

  it('records a source that fails instead of failing the log', async () => {
    unregister.push(
      registerDebugLogHeader('broken', () => {
        throw new Error('no access');
      }),
      registerDebugLogHeader('fine', () => 1),
    );

    assert.deepEqual(await collectDebugLogHeader(), {
      broken: { error: { name: 'Error', message: 'no access' } },
      fine: 1,
    });
  });

  it('reads the samplers now, a failing one as an error value', () => {
    unregister.push(
      registerDebugLogSampler('audio', () => ({ type: 'playback' })),
      registerDebugLogSampler('bad', () => {
        throw new Error('x');
      }),
    );

    assert.deepEqual(readDebugLogSamples(), {
      audio: { type: 'playback' },
      bad: { error: { name: 'Error', message: 'x' } },
    });
  });
});

describe('debug log dump', () => {
  const dump = buildDebugLogDump({
    stored: {
      entries: [
        { t: 1, at: 10, session: 1, area: 'a', event: 'one' },
        { t: 2.5, at: 11, session: 1, area: 'a', event: 'two', data: { n: 1 } },
      ],
      sessions: [{ id: 1, startedAt: 1_700_000_000_000 }],
      dropped: 7,
    },
    environment: { userAgent: 'test' },
    header: { audio: { sessionType: 'playback' } },
    nowMs: 1_700_000_100_000,
  });

  it('has the format, the times as dates, the header and the events', () => {
    assert.equal(dump.format, 'choirlms-debug-log');
    assert.equal(dump.createdAt, '2023-11-14T22:15:00.000Z');
    assert.equal(dump.sessions[0].startedAt, '2023-11-14T22:13:20.000Z');
    assert.equal(dump.dropped, 7);
    assert.deepEqual(dump.header, { audio: { sessionType: 'playback' } });
  });

  it('serializes to valid JSON with one event to a line', () => {
    const text = serializeDebugLogDump(dump);
    const parsed = JSON.parse(text) as typeof dump;

    assert.deepEqual(parsed.entries, dump.entries);
    assert.equal(parsed.environment.userAgent, 'test');
    assert.equal(
      text.split('\n').filter((line) => line.includes('"event"')).length,
      2,
    );
  });

  it('serializes a log with no events', () => {
    const empty = buildDebugLogDump({
      stored: { entries: [], sessions: [], dropped: 0 },
      environment: {},
      header: {},
      nowMs: 0,
    });

    assert.deepEqual(
      (JSON.parse(serializeDebugLogDump(empty)) as typeof dump).entries,
      [],
    );
  });
});

describe('fitting the dump to a share sheet', () => {
  const many = buildDebugLogDump({
    stored: {
      entries: Array.from({ length: 200 }, (_, index) => ({
        t: index,
        at: 1_000 + index,
        session: 1,
        area: 'sample',
        event: 'state',
        data: { index, note: 'x'.repeat(40) },
      })),
      sessions: [{ id: 1, startedAt: 0 }],
      dropped: 3,
    },
    environment: { userAgent: 'test' },
    header: {},
    nowMs: 0,
  });
  const fullLength = serializeDebugLogDump(many).length;

  it('leaves a log that fits as it is', () => {
    assert.equal(fitDebugLogDump(many, fullLength + 100), many);
  });

  it('keeps the newest events that fit and says how many it left out', () => {
    const limit = Math.floor(fullLength / 2);
    const fitted = fitDebugLogDump(many, limit);
    const text = serializeDebugLogDump(fitted);
    const parsed = JSON.parse(text) as typeof many;

    assert.ok(text.length <= limit, `${text.length} > ${limit}`);
    assert.ok((fitted.trimmed ?? 0) > 0);
    assert.equal(parsed.trimmed, fitted.trimmed);
    assert.equal(parsed.entries.length + (fitted.trimmed ?? 0), 200);
    assert.equal(parsed.entries.at(-1)?.data?.index, 199);
    // Dropped by the buffer is a different count, kept as it was.
    assert.equal(parsed.dropped, 3);
  });

  it('keeps no events when even one does not fit, and stays valid JSON', () => {
    const fitted = fitDebugLogDump(many, 10);

    assert.equal(fitted.trimmed, 200);
    assert.deepEqual(
      (JSON.parse(serializeDebugLogDump(fitted)) as typeof many).entries,
      [],
    );
  });
});
