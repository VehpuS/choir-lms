import type { IntroToneVoice } from '@org/audio-library-models';
import {
  encodeWavParts,
  floatToInt16,
  type LeadInPlan,
} from '@org/audio-mixing';

import type { PianoVoice } from '../../piano/piano-voice';
import {
  scheduleLeadInSound,
  type LeadInAudioContext,
  type WritableAudioBufferLike,
} from './lead-in-sound';

/**
 * The lead-in as a short sound file (track-lead-in 7.3), for a start with the
 * app in the background: a hidden page cannot keep the playback context's
 * clock, but the track's own player can play a file. The same clicks, bed and
 * starting note as the scheduled lead-in are rendered offline, up to the
 * music's entry; a note carried into the music is cut there.
 */

export const LEAD_IN_WAV_SAMPLE_RATE = 44_100;
const CHANNELS = 1;

/** An `OfflineAudioContext`, as far as the render needs it. */
export type OfflineLeadInContext = LeadInAudioContext & {
  startRendering: () => Promise<WritableAudioBufferLike>;
};

export type LeadInWavDependencies = {
  createContext: (
    channels: number,
    length: number,
    sampleRate: number,
  ) => OfflineLeadInContext;
  /** A voice on the offline context; it is loaded before the render. */
  voiceFor: (
    context: OfflineLeadInContext,
    voice: IntroToneVoice,
  ) => PianoVoice;
};

/** Only an item start, whose track starts at the music's entry, can be a file. */
export const canRenderLeadInWav = (plan: LeadInPlan) =>
  plan.trackStartMs === plan.totalMs && plan.totalMs > 0;

/** The WAV file's parts, to hand to `new Blob(parts, { type: 'audio/wav' })`. */
export const renderLeadInWav = async (
  plan: LeadInPlan,
  dependencies: LeadInWavDependencies,
): Promise<Uint8Array[]> => {
  const length = Math.ceil((plan.totalMs / 1_000) * LEAD_IN_WAV_SAMPLE_RATE);
  const context = dependencies.createContext(
    CHANNELS,
    length,
    LEAD_IN_WAV_SAMPLE_RATE,
  );
  const voices = new Map<IntroToneVoice, PianoVoice>();
  const voiceFor = (kind: IntroToneVoice) => {
    let voice = voices.get(kind);

    if (!voice) {
      voice = dependencies.voiceFor(context, kind);
      voices.set(kind, voice);
    }

    return voice;
  };

  if (plan.tone) {
    await voiceFor(plan.tone.voice).load();
  }

  scheduleLeadInSound({
    context,
    plan,
    startAt: 0,
    destination: context.destination,
    voiceFor,
  });

  const rendered = await context.startRendering();
  const samples = rendered.getChannelData(0).subarray(0, length);

  voices.forEach((voice) => {
    voice.dispose();
  });

  return encodeWavParts([floatToInt16(samples)], {
    channels: CHANNELS,
    sampleRate: LEAD_IN_WAV_SAMPLE_RATE,
  });
};
