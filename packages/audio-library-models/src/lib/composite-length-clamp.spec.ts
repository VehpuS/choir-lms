import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createCompositeSource } from './composite-playable.ts';
import {
  createDriveAudioSource,
  createLoopPlayableItem,
  type NamedLoop,
} from './rehearsal-domain.ts';

const COMPOSITE = {
  id: 'c1',
  name: 'Ubi caritas',
  createdAt: '2026-12-18T10:00:00.000Z',
  markers: [
    {
      id: 'late',
      name: 'Coda',
      positionMs: 150_000,
      createdAt: '2026-12-18T10:00:00.000Z',
    },
    {
      id: 'early',
      name: 'Entry',
      positionMs: 42_000,
      createdAt: '2026-12-18T10:00:00.000Z',
    },
  ],
};
const LOOP: NamedLoop = {
  id: 'l1',
  name: 'Ending',
  sourceId: 'c1',
  sourceName: 'Ubi caritas',
  ownerKind: 'composite',
  startMs: 90_000,
  endMs: 140_000,
  ownerId: 'me',
  createdAt: '2026-12-18T10:00:00.000Z',
  updatedAt: '2026-12-18T10:00:00.000Z',
};

describe('composite length clamp (composite-loops-and-markers 3.2)', () => {
  it('reads markers past a shorter composite at its end, keeping order', () => {
    const source = createCompositeSource(COMPOSITE, { durationMs: 120_000 });

    assert.deepEqual(
      source.markers?.map(({ id, positionMs }) => [id, positionMs]),
      [
        ['early', 42_000],
        ['late', 120_000],
      ],
    );
  });

  it('leaves markers as saved while the length is not known', () => {
    const source = createCompositeSource(COMPOSITE);

    assert.deepEqual(
      source.markers?.map(({ positionMs }) => positionMs),
      [42_000, 150_000],
    );
  });

  it('reads a loop range inside the composite length', () => {
    const item = createLoopPlayableItem(
      LOOP,
      createCompositeSource(COMPOSITE, { durationMs: 120_000 }),
    );

    assert.deepEqual(item.range, { startMs: 90_000, endMs: 120_000 });
  });

  it('never clamps a loop on a track', () => {
    const track = {
      ...createDriveAudioSource({
        driveFileId: 'd1',
        name: 'Soprano',
        mimeType: 'audio/mpeg',
        availability: { status: 'available' },
      } as Parameters<typeof createDriveAudioSource>[0]),
      durationMs: 120_000,
    };
    const item = createLoopPlayableItem(
      { ...LOOP, ownerKind: undefined, sourceId: track.id },
      track,
    );

    assert.deepEqual(item.range, { startMs: 90_000, endMs: 140_000 });
  });
});
