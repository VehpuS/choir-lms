import type { IntroToneVoice } from '@org/audio-library-models';
import { renderLeadInClick, type LeadInPlan } from '@org/audio-mixing';

import type { PianoNoteHandle, PianoVoice } from '../../piano/piano-voice';
import type {
  AudioBufferLike,
  AudioContextLike,
  AudioNodeLike,
  BufferSourceNodeLike,
} from '../../piano/web-audio-types';

/**
 * The lead-in's sound (track-lead-in 3.1): the plan's clicks as short
 * scheduled buffers, the starting tone through the piano's voices, and a
 * near-silent bed under the whole count, so the page counts as playing audio
 * through a silent lead-in and between clicks (design Decision 4). Everything
 * is scheduled on the context's clock from `startAt`, so the media element's
 * join can be timed against the same clock. It does not touch the track.
 */

const MS_PER_SECOND = 1_000;
/** The bed's level: about −90 dBFS, far below hearing, but not silence. */
const BED_LEVEL = 3e-5;
const BED_HZ = 100;
const BED_SECONDS = 1;

/** A buffer this module can fill, as `AudioContext.createBuffer` returns. */
export type WritableAudioBufferLike = AudioBufferLike & {
  getChannelData: (channel: number) => Float32Array;
};

export type LeadInAudioContext = AudioContextLike & {
  readonly sampleRate: number;
  createBuffer: (
    channels: number,
    length: number,
    sampleRate: number,
  ) => WritableAudioBufferLike;
};

export type LeadInSoundOptions = {
  context: LeadInAudioContext;
  plan: LeadInPlan;
  /**
   * When the lead-in starts, in context seconds. A time already past starts
   * it now, so its beats keep their spacing.
   */
  startAt: number;
  /** Where the clicks, tone and bed go (the playback output). */
  destination: AudioNodeLike;
  /** The piano voice for the tone, created on the same context. */
  voiceFor: (voice: IntroToneVoice) => PianoVoice;
};

export type LeadInSound = {
  /** When the lead-in starts, after a past `startAt` was moved to now. */
  startAt: number;
  /** When the music comes in: the lead-in's start plus its total length. */
  entryAt: number;
  /** When the last of its sound (a tone carried into the music) has ended. */
  endAt: number;
  /** Silences what is still to come or sounding, and frees its nodes. */
  stop: () => void;
};

type Buffers = {
  accent: WritableAudioBufferLike;
  beat: WritableAudioBufferLike;
  bed: WritableAudioBufferLike;
};

const buffersByContext = new WeakMap<LeadInAudioContext, Buffers>();

const fill = (
  context: LeadInAudioContext,
  samples: Float32Array,
): WritableAudioBufferLike => {
  const buffer = context.createBuffer(1, samples.length, context.sampleRate);

  buffer.getChannelData(0).set(samples);

  return buffer;
};

/** The click and bed buffers, rendered once per context. */
const buffersFor = (context: LeadInAudioContext): Buffers => {
  const cached = buffersByContext.get(context);

  if (cached) {
    return cached;
  }

  const { sampleRate } = context;
  // A whole number of cycles, so the loop joins without a step.
  const bedLength = Math.round(BED_SECONDS * sampleRate);
  const bed = Float32Array.from(
    { length: bedLength },
    (_, index) =>
      BED_LEVEL * Math.sin((2 * Math.PI * BED_HZ * index) / sampleRate),
  );
  const buffers = {
    accent: fill(context, renderLeadInClick(sampleRate, true)),
    beat: fill(context, renderLeadInClick(sampleRate, false)),
    bed: fill(context, bed),
  };

  buffersByContext.set(context, buffers);

  return buffers;
};

/** A level in dB below full scale as a gain. */
export const dbToGain = (db: number) => 10 ** (db / 20);

export const scheduleLeadInSound = ({
  context,
  plan,
  startAt: requestedStartAt,
  destination,
  voiceFor,
}: LeadInSoundOptions): LeadInSound => {
  const startAt = Math.max(requestedStartAt, context.currentTime);
  const at = (ms: number) => startAt + ms / MS_PER_SECOND;
  const entryAt = at(plan.totalMs);
  const buffers = buffersFor(context);
  const output = context.createGain();
  const sources: BufferSourceNodeLike[] = [];

  output.connect(destination);

  const bed = context.createBufferSource();

  bed.buffer = buffers.bed;
  bed.loop = true;
  bed.connect(output);
  bed.start(startAt);
  bed.stop(entryAt);
  sources.push(bed);

  plan.beats.forEach((beat) => {
    const click = context.createBufferSource();

    click.buffer = beat.accent ? buffers.accent : buffers.beat;
    click.connect(output);
    click.start(at(beat.atMs));
    sources.push(click);
  });

  let note: PianoNoteHandle | null = null;
  let endAt = entryAt;

  if (plan.tone) {
    const { tone } = plan;
    const level = dbToGain(tone.levelDb);
    const toneGain = context.createGain();

    toneGain.gain.value = level;
    toneGain.gain.setValueAtTime(level, at(tone.fadeStartMs));
    toneGain.gain.linearRampToValueAtTime(0, at(tone.endMs));
    toneGain.connect(output);
    note = voiceFor(tone.voice).noteOn(tone.midi, 1, {
      at: at(tone.startMs),
      destination: toneGain,
    });
    note.release(at(tone.endMs));
    endAt = Math.max(endAt, at(tone.endMs));
  }

  let stopped = false;

  return {
    startAt,
    entryAt,
    endAt,
    stop: () => {
      if (stopped) {
        return;
      }

      stopped = true;
      // Disconnecting the output silences everything at once, including a
      // tone whose release was already scheduled; stopping the sources frees
      // the ones still waiting to start.
      output.disconnect();
      sources.forEach((source) => {
        try {
          source.stop(context.currentTime);
        } catch {
          // Older browsers refuse a second stop; the source is silent anyway.
        }
      });
      note?.release();
    },
  };
};
