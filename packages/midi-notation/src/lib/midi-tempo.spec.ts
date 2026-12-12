import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

import type { Midi as MidiClass } from '@tonejs/midi';

import { extractMidiTempo } from './midi-tempo.ts';

const { Midi } = createRequire(import.meta.url)('@tonejs/midi') as {
  Midi: typeof MidiClass;
};

const midiFile = (options: {
  tempos?: readonly { ticks: number; bpm: number }[];
  timeSignatures?: readonly {
    ticks: number;
    timeSignature: [number, number];
  }[];
}) => {
  const midi = new Midi();

  for (const tempo of options.tempos ?? []) {
    midi.header.tempos.push({ ...tempo });
  }
  for (const signature of options.timeSignatures ?? []) {
    midi.header.timeSignatures.push({ ...signature });
  }
  midi.header.update();
  midi.addTrack().addNote({ midi: 57, ticks: 0, durationTicks: 480 });

  return midi.toArray();
};

describe('extractMidiTempo', () => {
  it('reads the opening tempo and time signature', () => {
    const bytes = midiFile({
      tempos: [{ ticks: 0, bpm: 139 }],
      timeSignatures: [{ ticks: 0, timeSignature: [4, 4] }],
    });

    assert.deepEqual(extractMidiTempo(bytes), {
      source: 'midi',
      bpm: 139,
      beatsPerBar: 4,
      beatUnit: 4,
    });
  });

  it('counts a 12/8 file in dotted quarters', () => {
    const bytes = midiFile({
      tempos: [{ ticks: 0, bpm: 204 }],
      timeSignatures: [{ ticks: 0, timeSignature: [12, 8] }],
    });

    assert.deepEqual(extractMidiTempo(bytes), {
      source: 'midi',
      bpm: 136,
      beatsPerBar: 4,
      beatUnit: 8,
    });
  });

  it('uses the earliest tempo when the tempo changes later', () => {
    const bytes = midiFile({
      tempos: [
        { ticks: 1920, bpm: 80 },
        { ticks: 0, bpm: 105 },
      ],
      timeSignatures: [
        { ticks: 1920, timeSignature: [3, 4] },
        { ticks: 0, timeSignature: [4, 4] },
      ],
    });

    assert.deepEqual(extractMidiTempo(bytes), {
      source: 'midi',
      bpm: 105,
      beatsPerBar: 4,
      beatUnit: 4,
    });
  });

  it('gives the tempo alone without a time signature', () => {
    const bytes = midiFile({ tempos: [{ ticks: 0, bpm: 90 }] });

    assert.deepEqual(extractMidiTempo(bytes), { source: 'midi', bpm: 90 });
  });

  it('gives nothing for a file without a tempo event', () => {
    assert.equal(extractMidiTempo(midiFile({})), null);
  });

  it('gives nothing for bytes that are not a MIDI file', () => {
    assert.equal(extractMidiTempo(new Uint8Array([1, 2, 3])), null);
  });
});
