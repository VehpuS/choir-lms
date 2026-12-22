import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { debugLog } from '../debug-log/debug-log-instance';
import {
  createPlaybackAudioContext,
  PLAYBACK_SAMPLE_RATE,
} from './create-playback-audio-context';

describe('createPlaybackAudioContext', () => {
  it('asks for the playback rate, whatever the output is doing now', () => {
    const calls: Array<unknown> = [];
    const Constructor = class {
      sampleRate = 48_000;
      constructor(options?: { sampleRate?: number }) {
        calls.push(options);
      }
    };

    const context = createPlaybackAudioContext(Constructor, 'test');

    assert.deepEqual(calls, [{ sampleRate: PLAYBACK_SAMPLE_RATE }]);
    assert.equal(context.sampleRate, 48_000);
  });

  it("falls back to the browser's own context where it refuses the rate", () => {
    const calls: Array<unknown> = [];
    const Constructor = class {
      sampleRate = 44_100;
      constructor(options?: { sampleRate?: number }) {
        calls.push(options);

        if (options) {
          throw new DOMException('not supported', 'NotSupportedError');
        }
      }
    };

    const context = createPlaybackAudioContext(Constructor, 'test');

    assert.deepEqual(calls, [{ sampleRate: PLAYBACK_SAMPLE_RATE }, undefined]);
    assert.equal(context.sampleRate, 44_100);
  });

  it('logs when the context changes state', () => {
    let fire: () => void = () => undefined;
    const Constructor = class {
      sampleRate = 48_000;
      state = 'running';
      addEventListener(_type: string, listener: () => void) {
        fire = listener;
      }
    };

    debugLog.clear();
    debugLog.setRecording(true);
    createPlaybackAudioContext(Constructor, 'engine');
    fire();
    debugLog.setRecording(false);

    const entry = debugLog
      .read()
      .entries.find(
        (item) => item.area === 'audio-context' && item.event === 'state',
      );

    debugLog.clear();

    assert.deepEqual(entry?.data, { purpose: 'engine', state: 'running' });
  });
});
