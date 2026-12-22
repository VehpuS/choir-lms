import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createAdjustedLoop,
  createAdjustedTrackSource,
  getAdjustedDurationMs,
  getAdjustedEntityDefaultName,
  getLoopDisplayDurationMs,
  getSourceDisplayDurationMs,
  hasSavableTransform,
  parseLoopTransform,
  parseSourceAdjustment,
} from './adjusted-entities.js';
import {
  createLoopPlayableItem,
  createTrackPlayableItem,
  type DriveAudioSource,
} from './rehearsal-domain.js';

const source: DriveAudioSource = {
  id: 'drive:file-1',
  provider: 'google-drive',
  driveFileId: 'file-1',
  name: 'Kyrie',
  mimeType: 'audio/mpeg',
  durationMs: 120_000,
  tags: ['Soprano'],
  sourceLocation: { pathSegments: ['Choir'] } as never,
  createdAt: '2026-10-01T00:00:00.000Z',
  availability: { status: 'available' } as never,
};
const slowAndLow = {
  pitchSemitones: -2,
  speedMultiplier: 0.8,
  tempoSource: 'multiplier' as const,
};

describe('adjusted tracks', () => {
  it('keeps the source audio reference but not its Drive provenance or tags', () => {
    const adjusted = createAdjustedTrackSource({
      createdAt: '2026-10-04T00:00:00.000Z',
      source,
      transform: slowAndLow,
    });

    assert.equal(adjusted.id, 'adjusted:drive:file-1:2026-10-04T00:00:00.000Z');
    assert.equal(adjusted.driveFileId, 'file-1');
    assert.equal(adjusted.name, 'Kyrie • 0.80× −2 st');
    assert.deepEqual(adjusted.adjustment, {
      sourceRef: 'drive:file-1',
      sourceName: 'Kyrie',
      transform: slowAndLow,
    });
    assert.equal(adjusted.tags, undefined);
    assert.equal(adjusted.sourceLocation, undefined);
  });

  it('does not copy the source lyrics', () => {
    const adjusted = createAdjustedTrackSource({
      source: {
        ...source,
        lyrics: {
          text: 'Kyrie eleison',
          updatedAt: '2026-10-01T00:00:00.000Z',
          origin: 'typed',
        },
      },
      transform: slowAndLow,
    });

    assert.equal(adjusted.lyrics, undefined);
  });

  it('does not copy the source sheet music', () => {
    const adjusted = createAdjustedTrackSource({
      source: {
        ...source,
        sheetMusic: [
          {
            id: 'sm-1',
            label: 'Full score',
            location: { kind: 'url', url: 'https://example.com/score.pdf' },
            format: 'pdf',
            addedAt: '2026-10-01T00:00:00.000Z',
          },
        ],
      },
      transform: slowAndLow,
    });

    assert.equal(adjusted.sheetMusic, undefined);
  });

  it('does not copy the source original-recording links', () => {
    const adjusted = createAdjustedTrackSource({
      source: {
        ...source,
        originalLinks: [
          {
            id: 'original:1',
            url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            service: 'youtube',
            label: 'Official video',
            embed: { kind: 'youtube', videoId: 'dQw4w9WgXcQ' },
            addedAt: '2026-10-01T00:00:00.000Z',
          },
        ],
      },
      transform: slowAndLow,
    });

    assert.equal(adjusted.originalLinks, undefined);
  });

  it('does not copy the source markers', () => {
    const adjusted = createAdjustedTrackSource({
      source: {
        ...source,
        markers: [
          {
            id: 'm1',
            name: 'Verse',
            positionMs: 1_000,
            createdAt: '2026-10-01T00:00:00.000Z',
          },
        ],
      },
      transform: slowAndLow,
    });

    assert.equal(adjusted.markers, undefined);
  });

  it('refuses to adjust an adjusted track or to save a neutral transform', () => {
    const adjusted = createAdjustedTrackSource({
      source,
      transform: slowAndLow,
    });

    assert.throws(() =>
      createAdjustedTrackSource({ source: adjusted, transform: slowAndLow }),
    );
    assert.throws(() =>
      createAdjustedTrackSource({
        source,
        transform: { ...slowAndLow, pitchSemitones: 0, speedMultiplier: 1 },
      }),
    );
  });

  it('plays with its own transform, while an ordinary track carries none', () => {
    const adjusted = createAdjustedTrackSource({
      source,
      transform: slowAndLow,
    });

    assert.deepEqual(createTrackPlayableItem(adjusted).transform, slowAndLow);
    assert.equal(createTrackPlayableItem(source).transform, undefined);
  });
});

describe('adjusted loops', () => {
  it('keeps the source, range and transform', () => {
    const loop = createAdjustedLoop({
      id: 'loop-1',
      name: 'Bars 1-4',
      ownerId: 'owner',
      source,
      startMs: 1000,
      endMs: 9000,
      transform: slowAndLow,
    });

    assert.equal(loop.sourceId, 'drive:file-1');
    assert.equal(loop.sourceName, 'Kyrie');
    assert.deepEqual(loop.transform, slowAndLow);
    assert.deepEqual(
      createLoopPlayableItem(loop, source).transform,
      slowAndLow,
    );
  });
});

describe('stored adjustment reads', () => {
  it('normalizes an out-of-range transform', () => {
    const adjustment = parseSourceAdjustment({
      sourceRef: 'drive:file-1',
      transform: { speedMultiplier: 9, pitchSemitones: 40 },
    });

    assert.equal(adjustment?.transform.speedMultiplier, 2);
    assert.equal(adjustment?.transform.pitchSemitones, 12);
  });

  it('rejects a missing source reference, a missing transform, and a neutral one', () => {
    assert.equal(parseSourceAdjustment({ transform: slowAndLow }), null);
    assert.equal(parseSourceAdjustment({ sourceRef: 'x' }), null);
    assert.equal(parseSourceAdjustment('nope'), null);
    assert.equal(parseLoopTransform(undefined), null);
    assert.equal(parseLoopTransform({ speedMultiplier: 1 }), null);
    assert.deepEqual(parseLoopTransform(slowAndLow), slowAndLow);
  });
});

describe('stored adjustment source names', () => {
  it('keeps a stored name and falls back to the reference when it is missing', () => {
    const base = { sourceRef: 'drive:file-1', transform: slowAndLow };

    assert.equal(
      parseSourceAdjustment({ ...base, sourceName: 'Kyrie' })?.sourceName,
      'Kyrie',
    );
    assert.equal(parseSourceAdjustment(base)?.sourceName, 'drive:file-1');
  });
});

describe('display durations', () => {
  it('scales an adjusted track and loop by speed and leaves ordinary ones alone', () => {
    const adjusted = createAdjustedTrackSource({
      source,
      transform: slowAndLow,
    });
    const loop = createAdjustedLoop({
      id: 'loop-1',
      name: 'Entrance',
      ownerId: 'owner',
      source,
      startMs: 10_000,
      endMs: 20_000,
      transform: { ...slowAndLow, speedMultiplier: 0.5 },
    });

    assert.equal(getSourceDisplayDurationMs(source), 120_000);
    assert.equal(getSourceDisplayDurationMs(adjusted), 150_000);
    assert.equal(getSourceDisplayDurationMs({}), undefined);
    assert.equal(
      getLoopDisplayDurationMs({ ...loop, transform: undefined }),
      10_000,
    );
    assert.equal(getLoopDisplayDurationMs(loop), 20_000);
  });
});

describe('transform helpers', () => {
  it('divides the source duration by the speed', () => {
    assert.equal(getAdjustedDurationMs(120_000, 0.5), 240_000);
    assert.equal(getAdjustedDurationMs(120_000, 2), 60_000);
  });

  it('names an entity with its shaped parts and leaves a neutral name alone', () => {
    assert.equal(
      getAdjustedEntityDefaultName('Kyrie', {
        ...slowAndLow,
        pitchSemitones: 0,
      }),
      'Kyrie • 0.80×',
    );
    assert.equal(
      getAdjustedEntityDefaultName('Kyrie', {
        pitchSemitones: 0,
        speedMultiplier: 1,
      }),
      'Kyrie',
    );
    assert.equal(hasSavableTransform(slowAndLow), true);
  });

  it('drops a media file extension from a default name but keeps other dots', () => {
    assert.equal(
      getAdjustedEntityDefaultName('This Masquerade.m4a', slowAndLow),
      'This Masquerade • 0.80× −2 st',
    );
    assert.equal(
      getAdjustedEntityDefaultName('Mass in B.minor Vol.2', slowAndLow),
      'Mass in B.minor Vol.2 • 0.80× −2 st',
    );
  });
});
