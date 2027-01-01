import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  blobOf,
  createMemoryAudioStore,
} from '../playback/audio-cache/audio-cache-test-helpers.js';
import { createPersistentAudioCache } from '../playback/audio-cache/persistent-audio-cache.js';
import { toLibraryScoreOwnerId } from '../playback/audio-cache/library-score-owner.js';
import { createOfflineStorageService } from './offline-storage-service.js';

const setup = async () => {
  const memory = createMemoryAudioStore();
  const cache = createPersistentAudioCache({
    budgetBytes: 1000,
    store: memory.store,
  });
  const calls = { cleared: 0, dropped: [] as string[] };
  const service = createOfflineStorageService({
    cache,
    memory: {
      clear: () => {
        calls.cleared += 1;
      },
      delete: (id) => {
        calls.dropped.push(id);
      },
    },
  });

  await cache.write('kept', 'v1', blobOf(10), { keep: true });
  await cache.write('auto-a', 'v1', blobOf(10));
  await cache.write('auto-b', 'v1', blobOf(10));

  return { calls, memory, service };
};

describe('offline storage service', () => {
  it('removes a selection from the store and the in-memory copy', async () => {
    const { calls, memory, service } = await setup();

    await service.removeMany(['kept', 'auto-a']);

    assert.deepEqual([...memory.records.keys()], ['auto-b']);
    assert.deepEqual(calls.dropped, ['kept', 'auto-a']);
  });

  it('removes a track’s score files with it', async () => {
    const { memory, service } = await setup();

    await memory.store.write(
      {
        driveFileId: 'score',
        kind: 'score',
        ownerIds: ['kept'],
        pinned: true,
        sizeBytes: 3,
        sourceVersion: 'score',
        touchedAt: 1,
      },
      blobOf(3),
    );
    await service.removeMany(['kept']);

    assert.equal(memory.records.has('score'), false);
  });

  it('clears the automatic cache and leaves kept files', async () => {
    const { calls, memory, service } = await setup();

    await service.clearAutomatic();

    assert.deepEqual([...memory.records.keys()], ['kept']);
    assert.deepEqual(calls.dropped.sort(), ['auto-a', 'auto-b']);
  });

  it('clears everything, kept files included', async () => {
    const { calls, memory, service } = await setup();

    await service.clearAll();

    assert.equal(memory.records.size, 0);
    assert.equal(calls.cleared, 1);
  });

  it('ends only a score’s own keep while a track still needs it', async () => {
    const { memory, service } = await setup();
    const owner = toLibraryScoreOwnerId('sm-1');

    await memory.store.write(
      {
        driveFileId: 'score',
        kind: 'score',
        ownerIds: ['kept', owner],
        pinned: true,
        sizeBytes: 3,
        sourceVersion: 'score',
        touchedAt: 1,
      },
      blobOf(3),
    );

    await service.removeMany(['score']);
    assert.deepEqual(memory.records.get('score')?.entry.ownerIds, ['kept']);

    await service.removeMany(['kept']);
    assert.equal(memory.records.has('score'), false);
  });
});
