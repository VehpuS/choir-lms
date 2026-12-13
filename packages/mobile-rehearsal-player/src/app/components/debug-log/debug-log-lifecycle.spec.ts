import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDebugLog } from './debug-log-core';
import { bindWatchersToRecording } from './debug-log-lifecycle';

const setup = () => {
  const log = createDebugLog({ now: () => 0, wallNow: () => 0 });
  const counts = { installed: 0, uninstalled: 0 };

  // Like the real watchers: installing writes events to the same log.
  bindWatchersToRecording(log, () => {
    counts.installed += 1;
    log.record('page', 'visibility', { state: 'visible' });
    log.record('sample', 'state', {});

    return () => {
      counts.uninstalled += 1;
    };
  });

  return { counts, log };
};

describe('bindWatchersToRecording', () => {
  it('installs once when recording starts, however many events installing writes', () => {
    const { counts, log } = setup();

    log.setRecording(true);

    assert.equal(counts.installed, 1);
    assert.deepEqual(
      log.read().entries.map((entry) => entry.event),
      ['recording-started', 'visibility', 'state'],
    );
  });

  it('removes them when recording stops, and installs again for the next recording', () => {
    const { counts, log } = setup();

    log.setRecording(true);
    log.setRecording(false);
    log.setRecording(true);

    assert.deepEqual(counts, { installed: 2, uninstalled: 1 });
  });

  it('installs nothing while recording is off', () => {
    const { counts, log } = setup();

    log.record('a', 'b');
    log.clear();

    assert.deepEqual(counts, { installed: 0, uninstalled: 0 });
  });

  it('copes with nothing to install, where there is no page', () => {
    const log = createDebugLog({ now: () => 0, wallNow: () => 0 });

    bindWatchersToRecording(log, () => null);

    assert.doesNotThrow(() => {
      log.setRecording(true);
      log.setRecording(false);
    });
  });
});
