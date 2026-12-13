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
const SOURCES_KEY = `choirlms:practice:sources:${OWNER_ID}`;
const LOOPS_KEY = `choirlms:practice:loops:${OWNER_ID}`;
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
  mutableAsyncStorage.setItem = ORIGINAL_ASYNC_STORAGE.setItem;
});

describe('intros in the practice repository', () => {
  it('round-trips an intro on a track and on a loop', async () => {
    useMemoryStorage(new Map());
    const repository = new AsyncStoragePracticeRepository();
    const loopIntro: ItemIntro = { leadIn: intro.leadIn };

    await repository.saveSource(OWNER_ID, { ...source, intro });
    await repository.saveLoop({ ...loop, intro: loopIntro });

    const [savedSource] = await repository.listSources(OWNER_ID);
    const [savedLoop] = await repository.listLoops(OWNER_ID);

    assert.deepEqual(savedSource?.intro, intro);
    assert.deepEqual(savedLoop?.intro, loopIntro);
  });

  it('keeps the intro when the track is saved again without it', async () => {
    useMemoryStorage(new Map());
    const repository = new AsyncStoragePracticeRepository();

    await repository.saveSource(OWNER_ID, { ...source, intro });
    await repository.saveSource(OWNER_ID, { ...source, name: 'Renamed.mp3' });

    const [savedSource] = await repository.listSources(OWNER_ID);

    assert.deepEqual(savedSource?.intro, intro);
  });

  it('repairs a stored intro and drops one that cannot be read', async () => {
    const storedSources = [
      {
        ...source,
        intro: { leadIn: { kind: 'silent', seconds: 90 }, trimStartMs: -5 },
      },
      { ...source, id: 'other', driveFileId: 'other', intro: 'count in' },
    ];
    const storedLoops = [{ ...loop, intro: { trimStartMs: 1400 } }];

    useMemoryStorage(
      new Map([
        [SOURCES_KEY, JSON.stringify(storedSources)],
        [LOOPS_KEY, JSON.stringify(storedLoops)],
      ]),
    );
    const repository = new AsyncStoragePracticeRepository();
    const sources = await repository.listSources(OWNER_ID);
    const [savedLoop] = await repository.listLoops(OWNER_ID);

    assert.deepEqual(sources.find(({ id }) => id === source.id)?.intro, {
      leadIn: { kind: 'silent', seconds: 30 },
    });
    assert.equal(
      'intro' in (sources.find(({ id }) => id === 'other') ?? {}),
      false,
    );
    // A loop has no trim, so an intro with only a trim is nothing.
    assert.equal(savedLoop?.id, loop.id);
    assert.equal('intro' in (savedLoop ?? {}), false);
  });
});
