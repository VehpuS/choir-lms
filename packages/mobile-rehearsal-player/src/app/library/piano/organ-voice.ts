import { midiToFrequency } from '@org/audio-library-models';

import {
  pianoVolumeToGain,
  type PianoNoteHandle,
  type PianoNoteOptions,
  type PianoVoice,
} from './piano-voice';
import type { AudioContextLike, GainNodeLike } from './web-audio-types';

const ATTACK_SECONDS = 0.02;
const RELEASE_SECONDS = 0.12;
/** Headroom so ten notes at full volume do not clip the output. */
const NOTE_LEVEL = 0.22;
/** A sine fundamental plus two quiet harmonics: [multiple, relative level]. */
const PARTIALS: readonly (readonly [number, number])[] = [
  [1, 1],
  [2, 0.25],
  [3, 0.12],
];
const STOP_MARGIN_SECONDS = 0.05;

/** The simple oscillator `Organ` sound; needs no assets. */
export const createOrganVoice = (context: AudioContextLike): PianoVoice => {
  const master = context.createGain();
  const live = new Set<() => void>();

  master.gain.value = 1;
  master.connect(context.destination);

  const noteOn = (
    midi: number,
    velocity: number,
    options: PianoNoteOptions = {},
  ): PianoNoteHandle => {
    const now = Math.max(
      options.at ?? context.currentTime,
      context.currentTime,
    );
    const level = NOTE_LEVEL * velocity;
    const envelope: GainNodeLike = context.createGain();
    const oscillators = PARTIALS.map(([multiple, level]) => {
      const oscillator = context.createOscillator();
      const partial = context.createGain();

      oscillator.type = 'sine';
      oscillator.frequency.value = midiToFrequency(midi) * multiple;
      partial.gain.value = level;
      oscillator.connect(partial);
      partial.connect(envelope);
      oscillator.start(now);

      return oscillator;
    });

    envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(level, now + ATTACK_SECONDS);
    envelope.connect(options.destination ?? master);

    let released = false;
    const release = (releaseAt?: number) => {
      if (released) {
        return;
      }

      released = true;
      live.delete(release);

      // A tail scheduled after the attack starts from the note's level; one
      // that starts now starts from wherever the envelope is.
      const isScheduled =
        releaseAt !== undefined &&
        releaseAt >= now + ATTACK_SECONDS &&
        releaseAt > context.currentTime;
      const from = isScheduled ? releaseAt : context.currentTime;

      if (isScheduled) {
        envelope.gain.setValueAtTime(level, from);
      } else {
        envelope.gain.cancelScheduledValues(from);
        envelope.gain.setValueAtTime(envelope.gain.value, from);
      }

      envelope.gain.linearRampToValueAtTime(0, from + RELEASE_SECONDS);
      oscillators.forEach((oscillator, index) => {
        oscillator.stop(from + RELEASE_SECONDS + STOP_MARGIN_SECONDS);

        if (index === 0) {
          oscillator.onended = () => {
            envelope.disconnect();
          };
        }
      });
    };

    live.add(release);

    return { release };
  };

  return {
    load: async () => undefined,
    noteOn,
    setVolume: (volume) => {
      master.gain.value = pianoVolumeToGain(volume);
    },
    dispose: () => {
      [...live].forEach((release) => {
        release();
      });
      master.disconnect();
    },
  };
};
