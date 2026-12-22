import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isCompositeLoop,
  resolveLoopOwnerFields,
  resolveLoopOwnerKind,
  withCompositeOwnerSources,
} from './composite-loop-owner.ts';
import { createCompositeSource } from './composite-playable.ts';
import type { CompositeTrack } from './composite-track.ts';
import { isNamedLoop, type DriveAudioSource } from './rehearsal-domain.ts';

const track = (id: string, durationMs: number): DriveAudioSource => ({
  id,
  provider: 'google-drive',
  driveFileId: `drive-${id}`,
  name: `Track ${id}`,
  mimeType: 'audio/mpeg',
  durationMs,
  createdAt: '2026-12-01T00:00:00.000Z',
  availability: { status: 'available' },
});
const composite: Pick<CompositeTrack, 'id' | 'name' | 'createdAt' | 'stems'> = {
  id: 'c1',
  name: 'Ubi caritas',
  createdAt: '2026-12-01T00:00:00.000Z',
  stems: [
    { id: 's1', trackId: 't1', name: 'Soprano', offsetMs: 0, mine: false },
    { id: 's2', trackId: 't2', name: 'Bass', offsetMs: 500, mine: false },
  ],
};
const loop = {
  id: 'loop-1',
  name: 'Bridge',
  sourceId: 'c1',
  sourceName: 'Ubi caritas',
  startMs: 65_000,
  endMs: 95_000,
  ownerId: 'local',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('composite loop owner', () => {
  it('stores the composite kind for a loop on a composite source only', () => {
    assert.equal(
      resolveLoopOwnerKind(createCompositeSource(composite)),
      'composite',
    );
    assert.equal(resolveLoopOwnerKind(track('t1', 1000)), undefined);
    assert.deepEqual(resolveLoopOwnerFields(createCompositeSource(composite)), {
      ownerKind: 'composite',
    });
    assert.deepEqual(resolveLoopOwnerFields(track('t1', 1000)), {});
  });

  it('tells a composite loop from a track loop', () => {
    assert.equal(isCompositeLoop({ ownerKind: 'composite' }), true);
    assert.equal(isCompositeLoop({}), false);
  });

  it('accepts the composite owner kind and rejects any other', () => {
    assert.equal(isNamedLoop({ ...loop, ownerKind: 'composite' }), true);
    assert.equal(isNamedLoop(loop), true);
    assert.equal(isNamedLoop({ ...loop, ownerKind: 'playlist' }), false);
  });

  it('adds each composite as an owner after the tracks, with its length from the stems', () => {
    const sources = [track('t1', 100_000), track('t2', 120_000)];
    const owners = withCompositeOwnerSources(sources, [composite]);

    assert.deepEqual(
      owners.map(({ id }) => id),
      ['t1', 't2', 'c1'],
    );
    assert.equal(owners[2]?.durationMs, 120_500);
    assert.equal(owners[2]?.name, 'Ubi caritas');
  });

  it('copies the tracks unchanged when there are no composites', () => {
    const sources = [track('t1', 100_000)];
    const owners = withCompositeOwnerSources(sources, []);

    assert.deepEqual(owners, sources);
    assert.notEqual(owners, sources);
  });
});
