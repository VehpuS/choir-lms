import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  createDriveAudioSource,
  type ItemIntro,
  type NamedLoop,
} from '@org/audio-library-models';
import AsyncStorage, {
  type AsyncStorageStatic,
} from '@react-native-async-storage/async-storage';

import { AsyncStoragePracticeRepository } from './rehearsal-playback.js';

const mutableAsyncStorage = AsyncStorage as unknown as AsyncStorageStatic;

const ORIGINAL_ASYNC_STORAGE = {
  getItem: mutableAsyncStorage.getItem,
  removeItem: mutableAsyncStorage.removeItem,
  setItem: mutableAsyncStorage.setItem,
};

const OWNER_ID = 'user-1';
const AT = '2026-12-12T10:00:00.000Z';

const source = createDriveAudioSource({
  driveFileId: 'drive-file-1',
  name: 'Full Choir.mp3',
  mimeType: 'audio/mpeg',
  durationMs: 240000,
  availability: { status: 'available' },
});

const intro: ItemIntro = {
  leadIn: { kind: 'silent', seconds: 3 },
  trimStartMs: 1400,
};

const loop: NamedLoop = {
  id: 'loop-1',
  name: 'Entrance',
  sourceId: source.id,
  sourceName: source.name,
  startMs: 1000,
  endMs: 9000,
  ownerId: OWNER_ID,
  createdAt: AT,
  updatedAt: AT,
};

const useMemoryStorage = (storage: Map<string, string>) => {
  mutableAsyncStorage.getItem = async (key) => storage.get(key) ?? null;
  mutableAsyncStorage.removeItem = async (key) => {
    storage.delete(key);
  };
  mutableAsyncStorage.setItem = async (key, value) => {
    storage.set(key, value);
  };
};

afterEach(() => {
  mutableAsyncStorage.getItem = ORIGINAL_ASYNC_STORAGE.getItem;
  mutableAsyncStorage.removeItem = ORIGINAL_ASYNC_STORAGE.removeItem;
});

mutableAsyncStorage.setItem = ORIGINAL_ASYNC_STORAGE.setItem;
const readTrackIntro = async (repository: AsyncStoragePracticeRepository) => {
  const sources = await repository.listSources(OWNER_ID);

  return sources.find(({ id }) => id === source.id)?.intro;
};

const readLoopIntro = async (repository: AsyncStoragePracticeRepository) => {
  const loops = await repository.listLoops(OWNER_ID);

  return loops.find(({ id }) => id === loop.id)?.intro;
};

const setUp = async () => {
  useMemoryStorage(new Map());
  const repository = new AsyncStoragePracticeRepository();

  await repository.saveSource(OWNER_ID, source);
  await repository.saveLoop(loop);

  return repository;
};

describe('saving an intro from the Intro sheet', () => {
  it('sets a track intro and leaves the rest of the track alone', async () => {
    const repository = await setUp();

    await repository.saveSourceIntro(OWNER_ID, source.id, intro);

    const saved = (await repository.listSources(OWNER_ID))[0];

    assert.deepEqual(saved?.intro, intro);
    assert.equal(saved?.name, source.name);
    assert.equal(saved?.driveFileId, source.driveFileId);
  });

  it('clamps the trim to the track and removes an intro with null', async () => {
    const repository = await setUp();

    await repository.saveSourceIntro(OWNER_ID, source.id, {
      trimStartMs: 999999,
    });
    assert.deepEqual(await readTrackIntro(repository), {
      trimStartMs: 239000,
    });

    await repository.saveSourceIntro(OWNER_ID, source.id, null);
    assert.equal(await readTrackIntro(repository), undefined);
  });

  it('removes the field when nothing usable is left', async () => {
    const repository = await setUp();

    await repository.saveSourceIntro(OWNER_ID, source.id, intro);
    await repository.saveSourceIntro(OWNER_ID, source.id, { trimStartMs: 0 });

    assert.equal(await readTrackIntro(repository), undefined);
  });

  it('sets and removes a loop intro without a trim', async () => {
    const repository = await setUp();

    await repository.saveLoopIntro(OWNER_ID, loop.id, intro);
    assert.deepEqual(await readLoopIntro(repository), {
      leadIn: intro.leadIn,
    });
    assert.equal((await repository.listLoops(OWNER_ID))[0]?.name, loop.name);

    await repository.saveLoopIntro(OWNER_ID, loop.id, null);
    assert.equal(await readLoopIntro(repository), undefined);
  });

  it('leaves the library untouched for an unknown id', async () => {
    const repository = await setUp();

    const sources = await repository.saveSourceIntro(OWNER_ID, 'nope', intro);
    const loops = await repository.saveLoopIntro(OWNER_ID, 'nope', intro);

    assert.equal(sources[0]?.intro, undefined);
    assert.equal(loops[0]?.intro, undefined);
  });
});
