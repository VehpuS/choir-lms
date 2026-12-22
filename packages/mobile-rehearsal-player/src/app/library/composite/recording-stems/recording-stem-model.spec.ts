import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CompositeTrack } from '@org/audio-library-models';

import { buildRecordingFixture } from '../../recording/recording-fixtures';
import {
  buildCompositePickerRows,
  buildRecordingPickerRows,
  canOfferAddToComposite,
  describeAddedStem,
} from './recording-stem-model';

const composite: Pick<CompositeTrack, 'id' | 'name' | 'stems'> = {
  id: 'c1',
  name: 'Ubi caritas',
  stems: [
    {
      id: 'stem-1',
      trackId: 'track-1',
      name: 'Alto',
      offsetMs: 0,
      mine: false,
    },
    {
      id: 'stem-2',
      trackId: 'track-2',
      name: 'Bass',
      offsetMs: 0,
      mine: false,
    },
  ],
};

const fits = buildRecordingFixture({ id: 'r-fit', name: 'Take 1' });
const slowed = buildRecordingFixture({
  id: 'r-slow',
  name: 'Slow take',
  shaping: { rate: 0.8, pitchSemitones: 0 },
});
const otherTrack = buildRecordingFixture({
  id: 'r-other',
  name: 'Other song',
  lineage: { track: { id: 'track-9', driveFileId: 'd9', name: 'Other.mp3' } },
});

describe('buildRecordingPickerRows', () => {
  it('lists recordings of the composite’s tracks, greying those that cannot join', () => {
    const rows = buildRecordingPickerRows(composite, [
      fits,
      slowed,
      otherTrack,
    ]);

    assert.deepEqual(
      rows.map((row) => [row.label, row.meta, row.disabledReason]),
      [
        ['Take 1', '0:42', undefined],
        [
          'Slow take',
          '0:42 · Recorded at a different speed or key',
          'Recorded at a different speed or key',
        ],
      ],
    );
  });

  it('greys a recording that is already a stem', () => {
    const withTake = {
      ...composite,
      stems: [
        ...composite.stems,
        {
          id: 'stem-3',
          trackId: 'track-1',
          recording: { id: 'r-fit', durationMs: 42_000 },
          name: 'Alto (Take 1)',
          offsetMs: 38_000,
          mine: true,
        },
      ],
    };

    assert.equal(
      buildRecordingPickerRows(withTake, [fits])[0]?.disabledReason,
      'Already a stem of this composite',
    );
  });
});

describe('buildCompositePickerRows', () => {
  it('lists only composites that hold the recording’s track', () => {
    const other = { ...composite, id: 'c2', name: 'Other', stems: [] };

    assert.deepEqual(
      buildCompositePickerRows([composite, other], fits).map((row) => [
        row.id,
        row.meta,
      ]),
      [['c1', '2 stems']],
    );
    assert.equal(canOfferAddToComposite([composite], fits), true);
    assert.equal(canOfferAddToComposite([composite], otherTrack), false);
  });
});

describe('describeAddedStem', () => {
  it('says a stem added while playing is heard from the next start', () => {
    assert.equal(
      describeAddedStem({
        stemName: 'Alto (Take 1)',
        compositeName: 'Ubi caritas',
        isPlaying: true,
      }),
      'Alto (Take 1) is now in Ubi caritas. You’ll hear it the next time it starts.',
    );
    assert.equal(
      describeAddedStem({
        stemName: 'Alto (Take 1)',
        compositeName: 'Ubi caritas',
        isPlaying: false,
      }),
      'Alto (Take 1) is now in Ubi caritas.',
    );
  });
});
