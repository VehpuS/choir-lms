import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createDebugLog,
  debugLogId,
  MAX_EVENTS_PER_WINDOW,
  scrubLogText,
  toLogValue,
  withoutNames,
  type DebugLogEntry,
} from './debug-log-core';

const setup = (capacity?: number) => {
  const clock = { perf: 1000, wall: 1_700_000_000_000 };
  const log = createDebugLog({
    now: () => clock.perf,
    wallNow: () => clock.wall,
    capacity,
  });

  return { clock, log };
};

describe('debug log recording', () => {
  it('writes nothing while recording is off', () => {
    const { log } = setup();

    log.record('audio', 'opened', { rate: 48_000 });
    log.mark('Sound is thin');

    assert.equal(log.read().entries.length, 0);
    assert.equal(log.getSnapshot().count, 0);
  });

  it('writes an event with its time, area and data once recording is on', () => {
    const { clock, log } = setup();

    log.setRecording(true);
    clock.perf += 1234.56;
    clock.wall += 1235;
    log.record('audio', 'opened', { rate: 48_000, ok: true });

    const [started, opened] = log.read().entries;

    assert.equal(started.event, 'recording-started');
    assert.deepEqual(opened, {
      t: 1234.6,
      at: 1_700_000_001_235,
      session: 1,
      area: 'audio',
      event: 'opened',
      data: { rate: 48_000, ok: true },
    });
  });

  it('marks the start and the end of a recording', () => {
    const { log } = setup();

    log.setRecording(true);
    log.setRecording(false);
    log.record('audio', 'late');

    assert.deepEqual(
      log.read().entries.map((entry) => entry.event),
      ['recording-started', 'recording-stopped'],
    );
    assert.equal(log.isRecording(), false);
  });

  it('puts a mark on the same timeline', () => {
    const { log } = setup();

    log.setRecording(true);
    log.mark('Sound is thin');

    const mark = log.read().entries.at(-1);

    assert.equal(mark?.area, 'mark');
    assert.deepEqual(mark?.data, { label: 'Sound is thin' });
  });
});

describe('debug log buffer', () => {
  it('drops the oldest events past its size and counts them', () => {
    const { log } = setup(3);

    log.setRecording(true);
    for (let index = 0; index < 4; index += 1) {
      log.record('a', `e${index}`);
    }

    // The start event and e0 and e1 were pushed out.
    assert.deepEqual(
      log.read().entries.map((entry) => entry.event),
      ['e1', 'e2', 'e3'],
    );
    assert.equal(log.getSnapshot().dropped, 2);
  });

  it('clears the events and the count of what was dropped', () => {
    const { log } = setup(2);

    log.setRecording(true);
    log.record('a', 'one');
    log.record('a', 'two');
    log.clear();

    assert.equal(log.read().entries.length, 0);
    assert.deepEqual(log.getSnapshot(), {
      isRecording: true,
      count: 0,
      dropped: 0,
    });
  });

  it('copies the data when it is written, so later changes do not rewrite it', () => {
    const { log } = setup();
    const data = { list: [1, 2] };

    log.setRecording(true);
    log.record('a', 'e', data);
    data.list.push(3);

    assert.deepEqual(log.read().entries.at(-1)?.data, { list: [1, 2] });
  });

  it('tells subscribers, and gives the same snapshot while nothing changed', () => {
    const { log } = setup();
    let calls = 0;
    const stop = log.subscribe(() => (calls += 1));
    const before = log.getSnapshot();

    log.setRecording(true);
    stop();
    log.record('a', 'after');

    assert.equal(calls, 1);
    assert.notEqual(log.getSnapshot(), before);
    assert.equal(log.getSnapshot(), log.getSnapshot());
  });
});

describe('debug log rate limit', () => {
  it('keeps the first events of a flood, drops and counts the rest, and says so once', () => {
    const { clock, log } = setup(5000);

    log.setRecording(true);
    for (let index = 0; index < MAX_EVENTS_PER_WINDOW + 100; index += 1) {
      log.record('a', 'flood');
    }

    assert.equal(log.read().entries.length, MAX_EVENTS_PER_WINDOW);

    clock.perf += 1000;
    log.record('a', 'later');

    const events = log.read().entries.map((entry) => entry.event);
    const marker = log
      .read()
      .entries.find((entry) => entry.event === 'rate-limited');

    assert.equal(events.filter((event) => event === 'rate-limited').length, 1);
    assert.deepEqual(marker?.data, {
      skipped: 101,
      perSecondLimit: MAX_EVENTS_PER_WINDOW,
    });
    assert.equal(events.at(-1), 'later');
    assert.equal(log.getSnapshot().dropped >= 101, true);
  });

  it('lets a steady log through, however long it runs', () => {
    const { clock, log } = setup(5000);

    log.setRecording(true);
    for (let second = 0; second < 5; second += 1) {
      for (let index = 0; index < 50; index += 1) {
        log.record('a', 'steady');
      }

      clock.perf += 1000;
    }

    assert.equal(
      log.read().entries.filter((entry) => entry.event === 'steady').length,
      250,
    );
    assert.equal(log.getSnapshot().dropped, 0);
  });
});

describe('debug log sessions', () => {
  it('keeps restored events under their own session and starts a new one', () => {
    const { log } = setup();
    const earlier: DebugLogEntry = {
      t: 5,
      at: 1,
      session: 1,
      area: 'a',
      event: 'old',
    };

    log.restore({
      entries: [earlier],
      sessions: [{ id: 1, startedAt: 1 }],
      dropped: 4,
    });
    log.setRecording(true);

    const { entries, sessions, dropped } = log.read();

    assert.deepEqual(
      entries.map((entry) => [entry.event, entry.session]),
      [
        ['old', 1],
        ['recording-started', 2],
      ],
    );
    assert.deepEqual(
      sessions.map((session) => session.id),
      [1, 2],
    );
    assert.equal(dropped, 4);
  });

  it('restores nothing from an empty log', () => {
    const { log } = setup();

    log.restore({ entries: [], sessions: [], dropped: 0 });

    assert.deepEqual(
      log.read().sessions.map((session) => session.id),
      [1],
    );
  });
});

describe('toLogValue', () => {
  it('keeps plain values and cuts long strings', () => {
    const words = 'word '.repeat(60);

    assert.equal(toLogValue(words), `${words.slice(0, 200)}…`);
    assert.equal(toLogValue(1.5), 1.5);
    assert.equal(toLogValue(true), true);
  });

  it('turns what JSON cannot hold into null, and drops functions and undefined', () => {
    assert.equal(toLogValue(Number.NaN), null);
    assert.equal(toLogValue(undefined), null);
    assert.deepEqual(toLogValue({ f: () => 1, u: undefined, n: 2 }), { n: 2 });
  });

  it('reads an error as its name and message', () => {
    assert.deepEqual(toLogValue(new TypeError('no')), {
      name: 'TypeError',
      message: 'no',
    });
  });

  it('trims long arrays and deep objects', () => {
    assert.equal((toLogValue(new Array(80).fill(1)) as unknown[]).length, 50);
    assert.deepEqual(toLogValue({ a: { b: { c: { d: { e: 1 } } } } }), {
      a: { b: { c: { d: '…' } } },
    });
  });
});

describe('debugLogId', () => {
  it('is the same short text for the same id, and different for another', () => {
    assert.equal(debugLogId('track:abc'), debugLogId('track:abc'));
    assert.notEqual(debugLogId('track:abc'), debugLogId('track:abd'));
    assert.match(debugLogId('track:abc'), /^[0-9a-f]{8}$/);
  });

  it('does not hold the id it stands for', () => {
    assert.equal(
      debugLogId('1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms').includes(
        '1Bxi',
      ),
      false,
    );
  });
});

describe('scrubLogText', () => {
  it('cuts an address to its host and removes long identifiers', () => {
    assert.equal(
      scrubLogText(
        'Failed to fetch https://www.googleapis.com/drive/v3/files/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms?alt=media',
      ),
      'Failed to fetch https://www.googleapis.com/…',
    );
    assert.equal(
      scrubLogText('file 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms gone'),
      'file …id… gone',
    );
  });

  it('removes email addresses, such as the account in a sign-in error', () => {
    assert.equal(
      scrubLogText('Access denied for singer.name+choir@gmail.com (403)'),
      'Access denied for …email… (403)',
    );
  });

  it('keeps ordinary text, device names and numbers', () => {
    assert.equal(scrubLogText('Soundcore P40i'), 'Soundcore P40i');
    assert.equal(
      scrubLogText('AppleWebKit/605.1.15 Mobile/15E148'),
      'AppleWebKit/605.1.15 Mobile/15E148',
    );
  });

  it('is applied to every string written to the log', () => {
    assert.deepEqual(
      toLogValue({ error: 'see https://x.example/a/b?token=secret' }),
      { error: 'see https://x.example/…' },
    );
  });
});

describe('withoutNames', () => {
  it('cuts the named items out of a message the app wrote', () => {
    assert.equal(
      withoutNames('Could not read "Alto Part" in Choir', [
        'Alto Part',
        'Choir',
      ]),
      'Could not read "…name…" in …name…',
    );
  });

  it('leaves names too short to be told from ordinary words', () => {
    assert.equal(withoutNames('a file failed', ['a', ' ']), 'a file failed');
  });
});
