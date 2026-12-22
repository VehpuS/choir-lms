import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  addLoopToPlaylist,
  createCompositeTrack,
  createDriveAudioSource,
  createPlaylist,
  type CompositeTrack,
  type NamedLoop,
} from '@org/audio-library-models';
import AsyncStorage, {
  type AsyncStorageStatic,
} from '@react-native-async-storage/async-storage';

import { updateStoredComposites } from './composites-storage.js';
import { createPlaybackQueue } from './playback-queue.js';
import { writeStoredCollection } from './practice-repository-storage.js';
import { AsyncStoragePracticeRepository } from './rehearsal-playback.js';

// Loops on composites (composite-loops-and-markers 2.2): saved with the
// composite as owner, named after it, and deleted with it.

const mutableAsyncStorage = AsyncStorage as unknown as AsyncStorageStatic;
const ORIGINAL = {
  getItem: mutableAsyncStorage.getItem,
  removeItem: mutableAsyncStorage.removeItem,
  setItem: mutableAsyncStorage.setItem,
};
const OWNER_ID = 'user-1';
const CREATED_AT = '2026-12-18T10:00:00.000Z';

afterEach(() => {
  mutableAsyncStorage.getItem = ORIGINAL.getItem;
  mutableAsyncStorage.removeItem = ORIGINAL.removeItem;
  mutableAsyncStorage.setItem = ORIGINAL.setItem;
});

const useMemoryStorage = () => {
  const storage = new Map<string, string>();

  mutableAsyncStorage.getItem = async (key) => storage.get(key) ?? null;
  mutableAsyncStorage.removeItem = async (key) => {
    storage.delete(key);
  };
  mutableAsyncStorage.setItem = async (key, value) => {
    storage.set(key, value);
  };
};

const track = (driveFileId: string) => ({
  ...createDriveAudioSource({
    driveFileId,
    name: driveFileId,
    mimeType: 'audio/mpeg',
    availability: { status: 'available' },
  } as Parameters<typeof createDriveAudioSource>[0]),
  durationMs: 120_000,
});

const makeComposite = (id: string, trackIds: string[]): CompositeTrack => {
  const made = createCompositeTrack({
    draft: {
      name: 'Ubi caritas',
      stems: trackIds.map((trackId) => ({ trackId, name: trackId })),
    },
    createId: () => id,
    createdAt: CREATED_AT,
  });

  assert.ok(made);

  return made;
};

const loopOn = (
  id: string,
  sourceId: string,
  extra: Partial<NamedLoop> = {},
): NamedLoop => ({
  id,
  name: id,
  sourceId,
  sourceName: 'old name',
  startMs: 65_000,
  endMs: 95_000,
  ownerId: OWNER_ID,
  createdAt: CREATED_AT,
  updatedAt: CREATED_AT,
  ...extra,
});

const seed = async () => {
  useMemoryStorage();

  const repository = new AsyncStoragePracticeRepository();
  const alto = track('alto');
  const bass = track('bass');

  await repository.saveSource(OWNER_ID, alto);
  await repository.saveSource(OWNER_ID, bass);

  const composite = makeComposite('ubi', [alto.id, bass.id]);
  const other = makeComposite('locus', [alto.id, bass.id]);

  await updateStoredComposites(OWNER_ID, () => [composite, other]);

  return { alto, bass, composite, other, repository };
};

describe('loops on composites', () => {
  it('saves a composite loop with its owner kind and the composite name', async () => {
    const { composite, repository } = await seed();

    await repository.saveLoop(
      loopOn('mix-loop', composite.id, { ownerKind: 'composite' }),
    );

    const [loop] = await repository.listLoops(OWNER_ID);

    assert.equal(loop.ownerKind, 'composite');
    assert.equal(loop.sourceName, 'Ubi caritas');
    assert.equal(loop.startMs, 65_000);
    assert.equal(loop.endMs, 95_000);
  });

  it('follows a composite rename and drops an owner kind it does not know', async () => {
    const { composite, alto, repository } = await seed();

    await writeStoredCollection('loops', OWNER_ID, [
      loopOn('mix-loop', composite.id, { ownerKind: 'composite' }),
      { ...loopOn('odd', alto.id), ownerKind: 'playlist' },
    ]);
    await updateStoredComposites(OWNER_ID, (composites) =>
      composites.map((item) =>
        item.id === composite.id ? { ...item, name: 'Ubi (final)' } : item,
      ),
    );

    const loops = await repository.listLoops(OWNER_ID);
    const byId = new Map(loops.map((loop) => [loop.id, loop]));

    assert.equal(byId.get('mix-loop')?.sourceName, 'Ubi (final)');
    assert.equal(byId.get('odd')?.ownerKind, undefined);
    assert.equal(byId.get('odd')?.sourceName, alto.name);
  });

  it('deletes a composite with its own loops only', async () => {
    const { alto, composite, other, repository } = await seed();

    await repository.saveLoop(
      loopOn('mix-loop', composite.id, { ownerKind: 'composite' }),
    );
    await repository.saveLoop(
      loopOn('other-mix', other.id, { ownerKind: 'composite' }),
    );
    await repository.saveLoop(loopOn('stem-loop', alto.id));

    const left = await repository.deleteComposite(OWNER_ID, composite.id);

    assert.deepEqual(
      left.map(({ id }) => id),
      [other.id],
    );
    assert.deepEqual(
      (await repository.listLoops(OWNER_ID)).map(({ id }) => id).sort(),
      ['other-mix', 'stem-loop'],
    );
    assert.ok(
      !(await repository.listLibraryFileTree(OWNER_ID)).fileLinks.some(
        ({ entityId }) => entityId === composite.id || entityId === 'mix-loop',
      ),
    );
  });

  it('plays a composite loop from a playlist over the composite', async () => {
    const { alto, bass, composite } = await seed();
    const loop = loopOn('mix-loop', composite.id, {
      ownerKind: 'composite',
      sourceName: composite.name,
    });
    const playlist = addLoopToPlaylist(
      createPlaylist({ name: 'Set', ownerId: OWNER_ID }),
      loop,
    );
    const queue = createPlaybackQueue(playlist, [loop], [alto, bass], {
      composites: [composite],
    });

    assert.equal(queue.items.length, 1);
    assert.equal(queue.items[0].kind, 'loop');
    assert.equal(queue.items[0].source.id, composite.id);
    assert.equal(queue.items[0].source.mimeType, 'audio/x-composite');
    assert.deepEqual(queue.items[0].range, {
      startMs: 65_000,
      endMs: 95_000,
    });
  });
});
