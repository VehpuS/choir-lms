import {
  type IntroTempoCandidate,
  scoreTempoCandidate,
} from '@org/audio-library-models';

import { readMidiFile } from './tone-midi.ts';

/**
 * The opening tempo and time signature of a Standard MIDI File, counted in
 * felt beats (see `scoreTempoCandidate`). Takes the file bytes and never
 * throws; a file with no tempo event, or bytes that are not a MIDI file, give
 * null, because the MIDI default of 120 is not something the score says.
 */
export const extractMidiTempo = (
  bytes: ArrayLike<number>,
): IntroTempoCandidate | null => {
  const midi = readMidiFile(bytes);
  const first = <T extends { ticks: number }>(events: readonly T[]) =>
    events.reduce<T | undefined>(
      (earliest, event) =>
        earliest === undefined || event.ticks < earliest.ticks
          ? event
          : earliest,
      undefined,
    );
  const tempo = midi ? first(midi.header.tempos) : undefined;

  if (!midi || !tempo) {
    return null;
  }

  const meter = first(midi.header.timeSignatures)?.timeSignature;

  return scoreTempoCandidate(
    {
      quarterBpm: tempo.bpm,
      meter: meter?.length === 2 ? [meter[0] ?? 0, meter[1] ?? 0] : undefined,
    },
    'midi',
  );
};
