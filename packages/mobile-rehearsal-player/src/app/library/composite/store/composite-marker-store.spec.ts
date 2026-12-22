import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CompositeTrack } from '@org/audio-library-models';

import { createCompositeStore } from './composite-store';

const DRAFT = {
  name: 'Ubi caritas',
  stems: [
    { trackId: 't-s', name: 'Soprano' },
    { trackId: 't-b', name: 'Bass' },
  ],
};

const setup = () => {
  let saved: CompositeTrack[] = [];
  let published = 0;
  const store = createCompositeStore({
    storage: {
      list: async () => saved,
      update: async (change) => {
        saved = change(saved);

        return saved;
      },
    },
  });

  store.subscribe(() => {
    published += 1;
  });

  return { store, saved: () => saved, published: () => published };
};

describe('composite store markers', () => {
  it('adds a marker at 0:42 on the composite, kept on its record', async () => {
    const t = setup();
    const made = await t.store.create(DRAFT);

    assert.ok(made);

    const write = await t.store.addMarker(
      made.id,
      { positionMs: 42_000 },
      { durationMs: 120_000 },
    );

    assert.equal(write.status, 'ok');
    assert.equal(write.marker?.name, 'Marker 1');
    assert.deepEqual(
      t.saved()[0].markers?.map(({ positionMs }) => positionMs),
      [42_000],
    );
    assert.deepEqual(t.store.getSnapshot()[0].markers, t.saved()[0].markers);
  });

  it('renames, moves inside the length, and deletes the last marker', async () => {
    const t = setup();
    const made = await t.store.create(DRAFT);

    assert.ok(made);

    const { marker } = await t.store.addMarker(made.id, { positionMs: 1_000 });

    assert.ok(marker);
    assert.equal(
      (await t.store.renameMarker(made.id, marker.id, 'Entry')).marker?.name,
      'Entry',
    );
    assert.equal(
      (
        await t.store.moveMarker(made.id, marker.id, 500_000, {
          durationMs: 120_000,
        })
      ).marker?.positionMs,
      120_000,
    );
    assert.equal((await t.store.deleteMarker(made.id, marker.id)).status, 'ok');
    assert.equal('markers' in t.saved()[0], false);
  });

  it('reports a missing composite or marker and publishes nothing', async () => {
    const t = setup();
    const made = await t.store.create(DRAFT);

    assert.ok(made);

    const before = t.published();

    assert.equal(
      (await t.store.addMarker('gone', { positionMs: 0 })).status,
      'not-found',
    );
    assert.equal(
      (await t.store.renameMarker(made.id, 'nope', 'x')).status,
      'marker-not-found',
    );
    assert.equal(t.published(), before);
  });
});
