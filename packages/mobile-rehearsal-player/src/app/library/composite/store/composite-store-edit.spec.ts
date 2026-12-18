import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { CompositeTrack } from '@org/audio-library-models';

import { createCompositeStore } from './composite-store';

const DRAFT = {
  name: 'Ubi caritas',
  stems: [
    { trackId: 't-s', name: 'Soprano' },
    { trackId: 't-a', name: 'Alto' },
    { trackId: 't-b', name: 'Bass' },
  ],
};

const setup = (onStemsChanged?: () => Promise<void>) => {
  let saved: CompositeTrack[] = [];
  const order: string[] = [];
  const changes: Array<[string[], string[]]> = [];
  const stemIds = (composite: CompositeTrack) =>
    composite.stems.map(({ id, offsetMs }) => `${id}@${offsetMs}`);
  const store = createCompositeStore({
    storage: {
      list: async () => saved,
      update: async (change) => {
        saved = change(saved);

        return saved;
      },
    },
    onStemsChanged: async (before, after) => {
      order.push('stems changed');
      changes.push([stemIds(before), stemIds(after)]);
      await onStemsChanged?.();
    },
  });

  store.subscribe(() => order.push('published'));

  return { store, order, changes };
};

describe('composite store stems hook', () => {
  it('reports a removed or moved stem with the composite before and after, then publishes', async () => {
    const t = setup();
    const made = await t.store.create(DRAFT);

    assert.ok(made);
    t.order.length = 0;
    await t.store.setStemOffset(made.id, 'stem-2', 1_000);
    await t.store.removeStem(made.id, 'stem-3');

    assert.deepEqual(t.changes, [
      [
        ['stem-1@0', 'stem-2@0', 'stem-3@0'],
        ['stem-1@0', 'stem-2@1000', 'stem-3@0'],
      ],
      [
        ['stem-1@0', 'stem-2@1000', 'stem-3@0'],
        ['stem-1@0', 'stem-2@1000'],
      ],
    ]);
    assert.deepEqual(t.order, [
      'stems changed',
      'published',
      'stems changed',
      'published',
    ]);
  });

  it('reports a relinked stem', async () => {
    const t = setup();
    const made = await t.store.create(DRAFT);

    assert.ok(made);
    await t.store.relinkStem(made.id, 'stem-1', 't-other');

    assert.equal(t.changes.length, 1);
  });

  it('says nothing for edits that cannot change the length, or that changed nothing', async () => {
    const t = setup();
    const made = await t.store.create(DRAFT);

    assert.ok(made);
    await t.store.rename(made.id, 'Locus iste');
    await t.store.renameStem(made.id, 'stem-1', 'Top');
    await t.store.removeStem(made.id, 'missing');
    await t.store.setStemOffset('missing', 'stem-1', 500);

    assert.deepEqual(t.changes, []);
  });

  it('still publishes the edit when the hook fails', async () => {
    const t = setup(async () => {
      throw new Error('storage unavailable');
    });
    const made = await t.store.create(DRAFT);

    assert.ok(made);
    await t.store.setStemOffset(made.id, 'stem-2', 1_000);

    assert.equal(t.store.getSnapshot()[0]?.stems[1]?.offsetMs, 1_000);
  });
});
