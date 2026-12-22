import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  CompositeTrack,
  DriveAudioSource,
  NamedLoop,
} from '@org/audio-library-models';

import {
  getKnownCompositeLengthMs,
  trimLoopsOfShortenedComposite,
  type CompositeLoopTrimDeps,
} from './trim-composite-loops';

const NOW = '2026-12-18T13:00:00.000Z';

const track = (id: string, durationMs?: number): DriveAudioSource => ({
  id,
  provider: 'google-drive',
  driveFileId: `drive-${id}`,
  name: `Track ${id}`,
  mimeType: 'audio/mpeg',
  durationMs,
  createdAt: '2026-12-01T00:00:00.000Z',
  availability: { status: 'available' },
});

const composite = (offsets: Record<string, number>): CompositeTrack =>
  ({
    id: 'c1',
    name: 'Ubi caritas',
    stems: Object.entries(offsets).map(([trackId, offsetMs], index) => ({
      id: `stem-${index + 1}`,
      trackId,
      name: trackId,
      offsetMs,
      mine: false,
    })),
  }) as CompositeTrack;

const loop = (
  id: string,
  startMs: number,
  endMs: number,
  sourceId = 'c1',
): NamedLoop => ({
  id,
  name: id,
  sourceId,
  sourceName: 'Ubi caritas',
  ownerKind: 'composite',
  startMs,
  endMs,
  ownerId: 'owner',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

const tracks = new Map([
  ['t1', track('t1', 10_000)],
  ['t2', track('t2', 6_000)],
]);

const setup = (loops: NamedLoop[]) => {
  const saved: NamedLoop[] = [];
  const deleted: string[] = [];
  const deps: CompositeLoopTrimDeps = {
    lengthOf: (value) =>
      getKnownCompositeLengthMs(value, (id) => tracks.get(id)),
    listLoops: async () => loops,
    saveLoop: async (value) => saved.push(value),
    deleteLoop: async (id) => deleted.push(id),
    pastEnd: 'move-to-end',
    now: () => NOW,
  };

  return { deps, saved, deleted };
};

describe('getKnownCompositeLengthMs', () => {
  it('is the composite length when every track is measured', () => {
    assert.equal(
      getKnownCompositeLengthMs(composite({ t1: 0, t2: 5_000 }), (id) =>
        tracks.get(id),
      ),
      11_000,
    );
  });

  it('is unknown when a stem track is missing or not measured', () => {
    assert.equal(
      getKnownCompositeLengthMs(composite({ t1: 0, gone: 0 }), (id) =>
        tracks.get(id),
      ),
      undefined,
    );
    assert.equal(
      getKnownCompositeLengthMs(composite({ t1: 0, t3: 0 }), () => track('t3')),
      undefined,
    );
  });
});

describe('trimLoopsOfShortenedComposite', () => {
  it('cuts the loops of a shorter composite at its new end and leaves other loops alone', async () => {
    const t = setup([
      loop('inside', 1_000, 9_000),
      loop('past', 8_000, 11_000),
      loop('after', 10_500, 11_000),
      loop('other', 8_000, 11_000, 'c2'),
    ]);
    const changed = await trimLoopsOfShortenedComposite(
      composite({ t1: 0, t2: 5_000 }),
      composite({ t1: 0, t2: 0 }),
      t.deps,
    );

    assert.equal(changed, 2);
    assert.deepEqual(
      t.saved.map(({ id, startMs, endMs, updatedAt }) => [
        id,
        startMs,
        endMs,
        updatedAt,
      ]),
      [
        ['past', 8_000, 10_000, NOW],
        ['after', 9_500, 10_000, NOW],
      ],
    );
  });

  it('deletes a loop past the end under the remove rule', async () => {
    const t = setup([loop('after', 10_500, 11_000)]);

    await trimLoopsOfShortenedComposite(
      composite({ t1: 0, t2: 5_000 }),
      composite({ t1: 0, t2: 0 }),
      { ...t.deps, pastEnd: 'remove' },
    );

    assert.deepEqual(t.deleted, ['after']);
  });

  it('changes nothing when the composite did not get shorter or a length is unknown', async () => {
    const t = setup([loop('past', 8_000, 11_000)]);

    await trimLoopsOfShortenedComposite(
      composite({ t1: 0, t2: 0 }),
      composite({ t1: 0, t2: 5_000 }),
      t.deps,
    );
    await trimLoopsOfShortenedComposite(
      composite({ t1: 0, t2: 5_000, gone: 0 }),
      composite({ t1: 0, t2: 0, gone: 0 }),
      t.deps,
    );

    assert.deepEqual(t.saved, []);
  });
});
