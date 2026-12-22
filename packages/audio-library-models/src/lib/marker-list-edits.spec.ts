import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addMarkerToList,
  deleteMarkerFromList,
  moveMarkerInList,
  renameMarkerInList,
} from './marker-list-edits.ts';
import { MAX_TRACK_MARKERS, type TrackMarker } from './track-markers.ts';

const marker = (id: string, positionMs: number, name = id): TrackMarker => ({
  id,
  name,
  positionMs,
  createdAt: '2026-12-18T10:00:00.000Z',
});
const context = {
  createId: () => 'new',
  now: () => '2026-12-18T11:00:00.000Z',
};

describe('marker list edits', () => {
  it('adds a marker with the next automatic name, in position order', () => {
    const result = addMarkerToList(
      [marker('a', 50_000, 'Marker 1')],
      { positionMs: 42_000 },
      context,
    );

    assert.equal(result.status, 'ok');
    assert.ok(result.status === 'ok');
    assert.deepEqual(result.marker, {
      id: 'new',
      name: 'Marker 2',
      positionMs: 42_000,
      createdAt: '2026-12-18T11:00:00.000Z',
    });
    assert.deepEqual(
      result.markers?.map(({ id }) => id),
      ['new', 'a'],
    );
  });

  it('pulls a position past the end back to the length', () => {
    const result = addMarkerToList(
      undefined,
      { positionMs: 200_000, name: '  Coda  ' },
      { ...context, durationMs: 120_000 },
    );

    assert.ok(result.status === 'ok');
    assert.equal(result.marker.positionMs, 120_000);
    assert.equal(result.marker.name, 'Coda');
  });

  it('refuses a bad position and a full list', () => {
    assert.deepEqual(addMarkerToList([], { positionMs: -1 }), {
      status: 'invalid-position',
    });
    const full = Array.from({ length: MAX_TRACK_MARKERS }, (_, index) =>
      marker(`m${index}`, index),
    );

    assert.deepEqual(addMarkerToList(full, { positionMs: 1 }), {
      status: 'limit-reached',
    });
  });

  it('renames, moves and deletes an existing marker', () => {
    const list = [marker('a', 10_000), marker('b', 20_000)];
    const renamed = renameMarkerInList(list, 'a', 'Entry');
    const moved = moveMarkerInList(list, 'a', 90_000, { durationMs: 60_000 });
    const removed = deleteMarkerFromList([marker('a', 10_000)], 'a');

    assert.ok(renamed.status === 'ok');
    assert.equal(renamed.markers?.[0].name, 'Entry');
    assert.ok(moved.status === 'ok');
    assert.deepEqual(
      moved.markers?.map(({ id, positionMs }) => [id, positionMs]),
      [
        ['b', 20_000],
        ['a', 60_000],
      ],
    );
    assert.ok(removed.status === 'ok');
    assert.equal(removed.markers, undefined);
    assert.equal(removed.marker.id, 'a');
  });

  it('reports a missing marker and a blank name', () => {
    assert.deepEqual(renameMarkerInList([], 'x', 'Name'), {
      status: 'marker-not-found',
    });
    assert.deepEqual(renameMarkerInList([marker('a', 0)], 'a', '   '), {
      status: 'invalid-name',
    });
    assert.deepEqual(moveMarkerInList([marker('a', 0)], 'a', Number.NaN), {
      status: 'invalid-position',
    });
    assert.deepEqual(deleteMarkerFromList(undefined, 'a'), {
      status: 'marker-not-found',
    });
  });
});
