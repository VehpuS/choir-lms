import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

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
});
