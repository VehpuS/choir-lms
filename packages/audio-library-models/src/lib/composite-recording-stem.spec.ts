import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addCompositeRecordingStem,
  getRecordingTrackStartMs,
  listCompositesForRecording,
  nameRecordingStem,
  planRecordingStem,
} from './composite-recording-stem.ts';
import type { CompositeTrack } from './composite-track.ts';
import { buildRecording } from './recording-test-fixtures.ts';

const composite: CompositeTrack = {
  id: 'c1',
  name: 'Kyrie mix',
  stems: [
    {
      id: 'stem-1',
      trackId: 'soprano',
      name: 'Soprano',
      offsetMs: 0,
      mine: true,
    },
    { id: 'stem-2', trackId: 'alto', name: 'Alto', offsetMs: 250, mine: false },
  ],
  defaultMix: { levels: {} },
  presets: [],
  createdAt: '2026-12-18T00:00:00.000Z',
};

const altoTake = buildRecording({
  id: 'rec-alto',
  name: 'Recording 2',
  durationMs: 8000,
  lineage: { track: { id: 'alto', driveFileId: 'd-alto', name: 'Alto' } },
  timeline: [
    {
      recordingStartMs: 0,
      recordingEndMs: 8000,
      trackStartMs: 12_000,
      held: false,
    },
  ],
});

describe('getRecordingTrackStartMs', () => {
  it('takes the first playing stretch back to the first sample', () => {
    assert.equal(getRecordingTrackStartMs(altoTake), 12_000);
  });

  it('skips a held start, so a count-in before the track is trimmed', () => {
    const start = getRecordingTrackStartMs({
      nudgeMs: 0,
      timeline: [
        {
          recordingStartMs: 0,
          recordingEndMs: 3000,
          trackStartMs: 0,
          held: true,
        },
        {
          recordingStartMs: 3000,
          recordingEndMs: 9000,
          trackStartMs: 0,
          held: false,
        },
      ],
    });

    assert.equal(start, -3000);
  });

  it('plays a positively nudged recording later', () => {
    assert.equal(
      getRecordingTrackStartMs({ ...altoTake, nudgeMs: 40 }),
      12_040,
    );
    assert.equal(
      getRecordingTrackStartMs({ ...altoTake, nudgeMs: -40 }),
      11_960,
    );
  });

  it('is undefined when the track never played', () => {
    assert.equal(
      getRecordingTrackStartMs({
        nudgeMs: 0,
        timeline: [
          {
            recordingStartMs: 0,
            recordingEndMs: 3000,
            trackStartMs: 0,
            held: true,
          },
        ],
      }),
      undefined,
    );
  });
});

describe('planRecordingStem', () => {
  it('lines the take up with the stem of its track, named after the part', () => {
    assert.deepEqual(planRecordingStem(composite, altoTake), {
      fits: true,
      anchorStemId: 'stem-2',
      offsetMs: 12_250,
      name: 'Alto (Recording 2)',
    });
  });

  it('refuses a recording whose track is not a stem', () => {
    const tenorTake = buildRecording({
      lineage: { track: { id: 'tenor', driveFileId: 'd', name: 'Tenor' } },
    });

    assert.deepEqual(planRecordingStem(composite, tenorTake), {
      fits: false,
      reason: 'track-not-in-composite',
    });
  });

  it('refuses a take sung at another speed or key', () => {
    assert.deepEqual(
      planRecordingStem(composite, {
        ...altoTake,
        shaping: { rate: 0.8, pitchSemitones: 0 },
      }),
      { fits: false, reason: 'shaped' },
    );
    assert.deepEqual(
      planRecordingStem(composite, {
        ...altoTake,
        shaping: { rate: 1, pitchSemitones: -2 },
      }),
      { fits: false, reason: 'shaped' },
    );
  });

  it('refuses a take with nothing to line up with', () => {
    assert.deepEqual(
      planRecordingStem(composite, {
        ...altoTake,
        timeline: [
          {
            recordingStartMs: 0,
            recordingEndMs: 8000,
            trackStartMs: 0,
            held: true,
          },
        ],
      }),
      { fits: false, reason: 'not-aligned' },
    );
  });

  it('does not line up with another recording stem of the same track', () => {
    const onlyRecording: CompositeTrack = {
      ...composite,
      stems: [
        composite.stems[0],
        {
          ...composite.stems[1],
          recording: { id: 'rec-old', durationMs: 5000 },
        },
      ],
    };

    assert.deepEqual(planRecordingStem(onlyRecording, altoTake), {
      fits: false,
      reason: 'track-not-in-composite',
    });
  });
});

describe('addCompositeRecordingStem', () => {
  it('adds the take as the last stem, marked as the user part', () => {
    const next = addCompositeRecordingStem(composite, altoTake);

    assert.ok(next);
    assert.deepEqual(next.stems[2], {
      id: 'stem-3',
      trackId: 'alto',
      recording: { id: 'rec-alto', durationMs: 8000 },
      name: 'Alto (Recording 2)',
      offsetMs: 12_250,
      mine: true,
    });
    assert.deepEqual(
      next.stems.map((stem) => stem.mine),
      [false, false, true],
    );
  });

  it('refuses the same recording twice', () => {
    const once = addCompositeRecordingStem(composite, altoTake);

    assert.ok(once);
    assert.equal(addCompositeRecordingStem(once, altoTake), null);
    assert.deepEqual(planRecordingStem(once, altoTake), {
      fits: false,
      reason: 'already-added',
    });
  });

  it('picks a stem id that is not taken', () => {
    const gapped: CompositeTrack = {
      ...composite,
      stems: [{ ...composite.stems[0], id: 'stem-3' }, composite.stems[1]],
    };

    assert.equal(
      addCompositeRecordingStem(gapped, altoTake)?.stems[2]?.id,
      'stem-4',
    );
  });
});

describe('nameRecordingStem', () => {
  it('keeps the name within the stem name limit', () => {
    assert.equal(
      nameRecordingStem('Alto', 'A very long recording name for the take')
        .length,
      40,
    );
  });
});

describe('listCompositesForRecording', () => {
  it('lists the composites that play the recording track', () => {
    const other: CompositeTrack = {
      ...composite,
      id: 'c2',
      stems: [composite.stems[0], { ...composite.stems[1], trackId: 'tenor' }],
    };

    assert.deepEqual(
      listCompositesForRecording([composite, other], altoTake).map(
        ({ id }) => id,
      ),
      ['c1'],
    );
  });
});
