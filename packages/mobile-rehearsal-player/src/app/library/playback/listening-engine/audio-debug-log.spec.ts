import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { debugLog } from '../../../components/debug-log/debug-log-instance';
import { watchMediaElement, WATCHED_ELEMENT_EVENTS } from './audio-debug-log';

const createElement = () => {
  const listeners = new Map<string, () => void>();

  return {
    element: {
      paused: false,
      ended: false,
      currentTime: 12.34,
      playbackRate: 1,
      volume: 1,
      muted: false,
      readyState: 4,
      networkState: 2,
      error: null,
      addEventListener: (type: string, listener: () => void) => {
        listeners.set(type, listener);
      },
    },
    fire: (type: string) => listeners.get(type)?.(),
    count: () => listeners.size,
  };
};

beforeEach(() => {
  debugLog.clear();
  debugLog.setRecording(true);
});

afterEach(() => {
  debugLog.setRecording(false);
  debugLog.clear();
});

describe('watchMediaElement', () => {
  it('logs each event with the element state and where it is', () => {
    const { element, fire } = createElement();

    watchMediaElement(element);
    fire('waiting');

    const entry = debugLog
      .read()
      .entries.find((item) => item.event === 'waiting');

    assert.equal(entry?.area, 'element');
    assert.deepEqual(entry?.data, {
      at: 12.3,
      paused: false,
      ended: false,
      rate: 1,
      volume: 1,
      muted: false,
      readyState: 4,
      networkState: 2,
      error: null,
    });
  });

  it('listens once to an element however often it is seen', () => {
    const { element, count } = createElement();

    watchMediaElement(element);
    watchMediaElement(element);

    assert.equal(count(), WATCHED_ELEMENT_EVENTS.length);
  });

  it('records nothing while recording is off', () => {
    const { element, fire } = createElement();

    watchMediaElement(element);
    debugLog.setRecording(false);
    debugLog.clear();
    fire('pause');

    assert.equal(debugLog.read().entries.length, 0);
  });
});
