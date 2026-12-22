import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  clearActiveCompositeEngine,
  getActiveCompositeEngine,
  getActiveEngineKind,
  setActiveCompositeEngine,
  subscribeActiveCompositeEngine,
  subscribeCompositeEnded,
} from './active-composite.js';
import { debugLog } from '../../../components/debug-log/debug-log-instance.js';
import { createTestEngine } from './composite-test-engine.js';

afterEach(() => clearActiveCompositeEngine());

describe('active composite', () => {
  it('holds one engine and notifies when it changes', () => {
    const first = createTestEngine();
    let changes = 0;
    const stop = subscribeActiveCompositeEngine(() => (changes += 1));

    setActiveCompositeEngine(first.engine);
    setActiveCompositeEngine(first.engine);

    assert.equal(getActiveCompositeEngine(), first.engine);
    assert.equal(changes, 1);
    stop();
  });

  it('disposes the previous engine when another is set or it is cleared', () => {
    const first = createTestEngine();
    const second = createTestEngine();

    setActiveCompositeEngine(first.engine);
    setActiveCompositeEngine(second.engine);

    assert.equal(first.state.disposed, true);
    assert.equal(second.state.disposed, false);

    clearActiveCompositeEngine();

    assert.equal(second.state.disposed, true);
    assert.equal(getActiveCompositeEngine(), null);
  });

  it('announces the end once per play to the end, and not for a replaced engine', () => {
    const first = createTestEngine();
    const second = createTestEngine();
    let ended = 0;
    const stop = subscribeCompositeEnded(() => (ended += 1));

    setActiveCompositeEngine(first.engine);
    first.finish();
    first.emit();

    assert.equal(ended, 1);

    setActiveCompositeEngine(second.engine);
    first.finish();

    assert.equal(ended, 1);
    stop();
  });

  it('records what the engine plays, a composite unless told otherwise', () => {
    const composite = createTestEngine();
    const track = createTestEngine();

    assert.equal(getActiveEngineKind(), null);

    setActiveCompositeEngine(composite.engine);
    assert.equal(getActiveEngineKind(), 'composite');

    setActiveCompositeEngine(track.engine, 'track');
    assert.equal(getActiveEngineKind(), 'track');

    clearActiveCompositeEngine();
    assert.equal(getActiveEngineKind(), null);
  });

  it('notifies without disposing when the same engine changes kind', () => {
    const test = createTestEngine();
    let changes = 0;
    const stop = subscribeActiveCompositeEngine(() => (changes += 1));

    setActiveCompositeEngine(test.engine, 'track');
    setActiveCompositeEngine(test.engine, 'composite');

    assert.equal(getActiveEngineKind(), 'composite');
    assert.equal(test.state.disposed, false);
    assert.equal(changes, 2);
    stop();
  });

  it('logs the engine becoming active and cleared, and each change with its position', () => {
    debugLog.clear();
    debugLog.setRecording(true);

    const test = createTestEngine();

    setActiveCompositeEngine(test.engine, 'track');
    test.engine.play();
    test.emit();
    clearActiveCompositeEngine();
    debugLog.setRecording(false);

    const events = debugLog
      .read()
      .entries.filter((entry) => entry.area === 'engine')
      .map((entry) => [entry.event, entry.data]);

    debugLog.clear();

    assert.deepEqual(events[0], ['active', { kind: 'track' }]);
    assert.equal(
      events.some(([event]) => event === 'change'),
      true,
    );
    assert.deepEqual(events.at(-1), ['cleared', { kind: null }]);
  });
});
