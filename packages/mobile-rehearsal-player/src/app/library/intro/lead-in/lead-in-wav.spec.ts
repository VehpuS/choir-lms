import { decodeWav, type LeadInPlan } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createFakeAudioContext } from '../../piano/fake-audio-context.js';
import type { PianoVoice } from '../../piano/piano-voice.js';
import {
  canRenderLeadInWav,
  LEAD_IN_WAV_SAMPLE_RATE,
  renderLeadInWav,
  type OfflineLeadInContext,
} from './lead-in-wav.js';

const plan: LeadInPlan = {
  totalMs: 1_000,
  beatMs: 500,
  beats: [
    { atMs: 0, bar: 1, beatInBar: 1, accent: true },
    { atMs: 500, bar: 1, beatInBar: 2, accent: false },
  ],
  showVisualCount: true,
  tone: {
    midi: 57,
    voice: 'organ',
    startMs: 0,
    fadeStartMs: 800,
    endMs: 1_000,
    levelDb: -12,
  },
  trackStartMs: 1_000,
  trackOffsetMs: 2_000,
  trackLeadMs: 0,
};

const join = (parts: Uint8Array[]) => {
  const bytes = new Uint8Array(
    parts.reduce((sum, part) => sum + part.length, 0),
  );
  let offset = 0;

  parts.forEach((part) => {
    bytes.set(part, offset);
    offset += part.length;
  });

  return bytes;
};

describe('renderLeadInWav', () => {
  it('renders the lead-in up to the music as a mono WAV, loading the tone voice first', async () => {
    const events: string[] = [];
    let created: { length: number; sampleRate: number } | null = null;
    const voice: PianoVoice = {
      load: async () => {
        events.push('load');
      },
      noteOn: () => {
        events.push('note');
        return { release: () => undefined };
      },
      setVolume: () => undefined,
      dispose: () => {
        events.push('dispose');
      },
    };

    const parts = await renderLeadInWav(plan, {
      createContext: (_channels, length, sampleRate) => {
        created = { length, sampleRate };
        const context = createFakeAudioContext();

        return Object.assign(context, {
          startRendering: async () => {
            events.push('render');
            const buffer = context.createBuffer(1, length, sampleRate);

            buffer.getChannelData(0).fill(0.5);
            return buffer;
          },
        }) as unknown as OfflineLeadInContext;
      },
      voiceFor: () => voice,
    });

    assert.deepEqual(created, {
      length: LEAD_IN_WAV_SAMPLE_RATE,
      sampleRate: LEAD_IN_WAV_SAMPLE_RATE,
    });
    assert.deepEqual(events, ['load', 'note', 'render', 'dispose']);

    const decoded = decodeWav(join(parts));

    assert.ok(decoded.ok);
    assert.equal(decoded.wav.channels, 1);
    assert.equal(decoded.wav.sampleRate, LEAD_IN_WAV_SAMPLE_RATE);
    assert.equal(decoded.wav.samples.length, LEAD_IN_WAV_SAMPLE_RATE);
    assert.equal(decoded.wav.samples[0], Math.round(0.5 * 32_767));
  });

  it('renders only an item start, not a punch whose track plays under the count', () => {
    assert.equal(canRenderLeadInWav(plan), true);
    assert.equal(canRenderLeadInWav({ ...plan, trackStartMs: 400 }), false);
    assert.equal(
      canRenderLeadInWav({ ...plan, totalMs: 0, trackStartMs: 0 }),
      false,
    );
  });
});
