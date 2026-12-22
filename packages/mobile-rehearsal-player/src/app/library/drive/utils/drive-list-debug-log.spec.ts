import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { startDriveListLog } from './drive-list-debug-log';

const setup = () => {
  const clock = { now: 100 };
  const events: Array<{ area: string; event: string; data?: unknown }> = [];
  const start = () =>
    startDriveListLog(
      { depth: 2, mode: 'browse', root: 'my-drive' },
      {
        now: () => clock.now,
        record: (area, event, data) => events.push({ area, event, data }),
      },
    );

  return { clock, events, start };
};

describe('startDriveListLog', () => {
  it('writes the start and the finish with how long it took', () => {
    const { clock, events, start } = setup();
    const list = start();

    clock.now = 350.26;
    list.finished();

    assert.deepEqual(events, [
      {
        area: 'drive',
        event: 'list-started',
        data: { depth: 2, mode: 'browse', root: 'my-drive' },
      },
      {
        area: 'drive',
        event: 'list-finished',
        data: { mode: 'browse', ms: 250.3 },
      },
    ]);
  });

  it('writes a failure with its message and whether Drive refused the session', () => {
    const { events, start } = setup();

    start().failed(new Error('Request had invalid authentication'), true);
    start().cancelled();

    assert.deepEqual(events.at(1), {
      area: 'drive',
      event: 'list-failed',
      data: {
        error: 'Request had invalid authentication',
        mode: 'browse',
        ms: 0,
        sessionRefused: true,
      },
    });
    assert.equal(events.at(3)?.event, 'list-cancelled');
  });
});
