import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { repairAudioCache } from './audio-cache-repair.js';
import { blobOf, createMemoryAudioStore } from './audio-cache-test-helpers.js';
import { createPersistentAudioCache } from './persistent-audio-cache.js';

/** A memory store whose own repair removes the ids the test names. */
const setUp = (brokenIds: string[]) => {
  const { records, store } = createMemoryAudioStore();

  store.repair = async () => {
    brokenIds.forEach((id) => records.delete(id));

    return { removed: brokenIds };
  };

  return { records, store };
};

const write = async (
  store: ReturnType<typeof setUp>['store'],
  driveFileId: string,
  extra: { kind?: 'score'; ownerIds?: string[]; pinned?: boolean } = {},
) => {
  await store.write(
    {
      driveFileId,
      sizeBytes: 10,
      sourceVersion: 'v1',
      touchedAt: 0,
      ...extra,
    },
    blobOf(10),
  );
};

describe('repairing the audio cache at launch', () => {
  it('names the kept tracks it removed so they can be kept again', async () => {
    const { store } = setUp(['kept-broken', 'automatic-broken']);

    await write(store, 'kept-broken', { pinned: true });
    await write(store, 'automatic-broken');
    await write(store, 'kept-fine', { pinned: true });

    const result = await repairAudioCache(store);

    assert.deepEqual(result.keptTracksRemoved, ['kept-broken']);
    assert.equal(result.removed, 2);
  });

  it('removes sheet music no kept track uses and trims shared sheet music', async () => {
    const { records, store } = setUp(['track-broken']);

    await write(store, 'track-broken', { pinned: true });
    await write(store, 'track-fine', { pinned: true });
    await write(store, 'score-orphan', {
      kind: 'score',
      ownerIds: ['track-broken'],
      pinned: true,
    });
    await write(store, 'score-shared', {
      kind: 'score',
      ownerIds: ['track-broken', 'track-fine'],
      pinned: true,
    });
    await write(store, 'score-legacy', { kind: 'score', pinned: true });

    const result = await repairAudioCache(store);

    assert.equal(result.removed, 2);
    assert.equal(records.has('score-orphan'), false);
    assert.deepEqual(records.get('score-shared')?.entry.ownerIds, [
      'track-fine',
    ]);
    // Stored before owners were recorded: left alone.
    assert.equal(records.has('score-legacy'), true);
  });

  it('leaves a score the library keeps by itself', async () => {
    const { records, store } = setUp([]);

    await write(store, 'score', {
      kind: 'score',
      ownerIds: ['track-gone', 'library-sheet-music:sm-1'],
      pinned: true,
    });
    await repairAudioCache(store);

    assert.deepEqual(records.get('score')?.entry.ownerIds, [
      'library-sheet-music:sm-1',
    ]);
  });

  it('never throws when the store fails', async () => {
    const { store } = setUp([]);

    store.list = () => Promise.reject(new Error('unavailable'));

    assert.deepEqual(await repairAudioCache(store), {
      keptTracksRemoved: [],
      removed: 0,
    });
  });

  it('runs in the cache queue and tells listeners when it removed something', async () => {
    const { store } = setUp(['broken']);
    const cache = createPersistentAudioCache({
      budgetBytes: () => 1000,
      store,
    });
    let changes = 0;

    await write(store, 'broken', { pinned: true });
    cache.subscribe(() => {
      changes += 1;
    });

    const result = await cache.repair();

    assert.deepEqual(result.keptTracksRemoved, ['broken']);
    assert.equal(changes, 1);
    assert.equal(await cache.pin('broken'), false);
  });
});
