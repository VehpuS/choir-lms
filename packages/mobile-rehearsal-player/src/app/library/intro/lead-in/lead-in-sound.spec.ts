import type { LeadInPlan } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createFakeAudioContext } from '../../piano/fake-audio-context.js';
import type { PianoNoteOptions, PianoVoice } from '../../piano/piano-voice.js';
import { dbToGain, scheduleLeadInSound } from './lead-in-sound.js';

const beat = (atMs: number, beatInBar: number, accent = false) => ({
  atMs,
  beatInBar,
  bar: 1,
  accent,
});

const countPlan: LeadInPlan = {
  totalMs: 2_000,
  beatMs: 500,
  beats: [beat(0, 1, true), beat(500, 2), beat(1_000, 3), beat(1_500, 4)],
  showVisualCount: true,
  tone: null,
  trackStartMs: 2_000,
  trackOffsetMs: 0,
  trackLeadMs: 0,
};

const createVoices = () => {
  const notes: {
    voice: string;
    midi: number;
    options?: PianoNoteOptions;
    releases: (number | undefined)[];
  }[] = [];
  const voiceFor = (voice: string): PianoVoice => ({
    load: async () => undefined,
    noteOn: (midi, _velocity, options) => {
      const note = {
        voice,
        midi,
        options,
        releases: [] as (number | undefined)[],
      };

      notes.push(note);

      return { release: (at) => note.releases.push(at) };
    },
    setVolume: () => undefined,
    dispose: () => undefined,
  });

  return { notes, voiceFor };
};

const schedule = (plan: LeadInPlan, startAt = 1, currentTime = 0) => {
  const context = createFakeAudioContext();
  const destination = context.createGain();
  const voices = createVoices();

  context.currentTime = currentTime;

  const sound = scheduleLeadInSound({
    context,
    plan,
    startAt,
    destination,
    voiceFor: voices.voiceFor,
  });

  return { context, destination, sound, ...voices };
};

describe('lead-in sound', () => {
  it('schedules a click on every beat, accented on the downbeat', () => {
    const { context } = schedule(countPlan);
    const clicks = context.sources.filter((source) => !source.loop);

    assert.deepEqual(
      clicks.map((click) => click.startedAt),
      [1, 1.5, 2, 2.5],
    );
    assert.notEqual(clicks[0].buffer, clicks[1].buffer);
    assert.equal(clicks[1].buffer, clicks[2].buffer);
  });

  it('runs a near-silent bed from the start to the music', () => {
    const { context, sound } = schedule({ ...countPlan, beats: [] });
    const [bed] = context.sources;

    assert.equal(bed.loop, true);
    assert.equal(bed.startedAt, 1);
    assert.equal(bed.stoppedAt, 3);
    assert.equal(sound.entryAt, 3);
    assert.equal(sound.endAt, 3);
  });

  it('sends everything through one output into the destination', () => {
    const { context, destination } = schedule(countPlan);
    const output = context.gains.find((gain) =>
      gain.connections.includes(destination),
    );

    assert.ok(output);
    assert.ok(
      context.sources.every((source) => source.connections.includes(output)),
    );
  });

  it('plays the tone at its level and fades it out by its end', () => {
    const { context, notes, sound } = schedule({
      ...countPlan,
      tone: {
        midi: 64,
        voice: 'organ',
        levelDb: -12,
        startMs: 0,
        fadeStartMs: 2_000,
        endMs: 2_400,
      },
    });
    const [note] = notes;
    const toneGain = context.gains.find(
      (gain) => gain === note.options?.destination,
    );

    assert.equal(note.voice, 'organ');
    assert.equal(note.midi, 64);
    assert.equal(note.options?.at, 1);
    assert.deepEqual(note.releases, [3.4]);
    assert.equal(toneGain?.gain.value, dbToGain(-12));
    assert.deepEqual(toneGain?.gain.events, [
      { kind: 'set', value: dbToGain(-12), time: 3 },
      { kind: 'linear', value: 0, time: 3.4 },
    ]);
    assert.ok(Math.abs(sound.endAt - 3.4) < 1e-9);
  });

  it('starts a lead-in asked for in the past now, keeping its spacing', () => {
    const { context, sound } = schedule(countPlan, 1, 4);

    assert.equal(sound.startAt, 4);
    assert.equal(sound.entryAt, 6);
    assert.deepEqual(
      context.sources.filter((source) => !source.loop).map((s) => s.startedAt),
      [4, 4.5, 5, 5.5],
    );
  });

  it('silences everything on stop, once', () => {
    const { context, destination, notes, sound } = schedule({
      ...countPlan,
      tone: {
        midi: 60,
        voice: 'piano',
        levelDb: -6,
        startMs: 0,
        fadeStartMs: 400,
        endMs: 480,
      },
    });
    const output = context.gains.find((gain) =>
      gain.connections.includes(destination),
    );

    context.currentTime = 1.2;
    sound.stop();
    sound.stop();

    assert.equal(output?.disconnected, true);
    assert.ok(context.sources.every((source) => source.stoppedAt === 1.2));
    assert.equal(notes[0].releases.length, 2);
  });

  it('renders the click buffers once per context', () => {
    const context = createFakeAudioContext();
    const voices = createVoices();
    const options = {
      context,
      plan: countPlan,
      destination: context.destination,
      voiceFor: voices.voiceFor,
    };

    scheduleLeadInSound({ ...options, startAt: 0 });
    scheduleLeadInSound({ ...options, startAt: 5 });

    const accents = new Set(
      context.sources.filter((s) => !s.loop).map((s) => s.buffer),
    );

    assert.equal(accents.size, 2);
  });
});
