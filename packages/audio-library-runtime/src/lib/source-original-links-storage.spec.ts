import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  MAX_ORIGINAL_RECORDING_LINKS,
  createDriveAudioSource,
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
const YOUTUBE_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

const source = createDriveAudioSource({
  driveFileId: 'drive-file-1',
  name: 'Full Choir.mp3',
  mimeType: 'audio/mpeg',
  durationMs: 240000,
  availability: { status: 'available' },
});

const storedLink = {
  id: 'original:1',
  url: YOUTUBE_URL,
  service: 'youtube',
  label: 'Official video',
  embed: { kind: 'youtube', videoId: 'dQw4w9WgXcQ' },
  addedAt: '2026-01-01T00:00:00.000Z',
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

const readLinks = async (repository: AsyncStoragePracticeRepository) => {
  return (await repository.listSources(OWNER_ID))[0]?.originalLinks;
};

const setUp = async () => {
  useMemoryStorage(new Map());
  const repository = new AsyncStoragePracticeRepository();

  await repository.saveSource(OWNER_ID, source);

  return repository;
};

afterEach(() => {
  mutableAsyncStorage.getItem = ORIGINAL_ASYNC_STORAGE.getItem;
  mutableAsyncStorage.removeItem = ORIGINAL_ASYNC_STORAGE.removeItem;
  mutableAsyncStorage.setItem = ORIGINAL_ASYNC_STORAGE.setItem;
});

describe('original-recording links when a track is read from storage', () => {
  it('reads stored links and drops ones that are not http links', async () => {
    useMemoryStorage(
      new Map([
        [
          SOURCES_KEY,
          JSON.stringify([
            {
              ...source,
              originalLinks: [
                storedLink,
                { ...storedLink, id: 'bad', url: 'javascript:alert(1)' },
              ],
            },
          ]),
        ],
      ]),
    );

    const links = await readLinks(new AsyncStoragePracticeRepository());

    assert.deepEqual(links, [storedLink]);
  });

  it('loads an old record without the field and drops a non-list value', async () => {
    useMemoryStorage(
      new Map([
        [
          SOURCES_KEY,
          JSON.stringify([
            source,
            { ...source, id: 'other', originalLinks: 'not a list' },
          ]),
        ],
      ]),
    );

    const sources = await new AsyncStoragePracticeRepository().listSources(
      OWNER_ID,
    );

    assert.equal(sources.length, 2);
    assert.ok(sources.every((read) => !('originalLinks' in read)));
  });

  it('keeps links when the track itself is saved again', async () => {
    const repository = await setUp();

    await repository.addOriginalLink(OWNER_ID, source.id, { url: YOUTUBE_URL });
    await repository.saveSource(OWNER_ID, { ...source, name: 'Renamed.mp3' });

    const [read] = await repository.listSources(OWNER_ID);

    assert.equal(read?.name, 'Renamed.mp3');
    assert.equal(read?.originalLinks?.length, 1);
  });
});

describe('original-recording links in the practice repository', () => {
  it('adds a pasted link with its service and embed', async () => {
    const repository = await setUp();

    const outcome = await repository.addOriginalLink(OWNER_ID, source.id, {
      url: 'https://youtu.be/dQw4w9WgXcQ',
    });
    const links = await readLinks(repository);

    assert.equal(outcome.status, 'added');
    assert.equal(links?.length, 1);
    assert.equal(links?.[0]?.service, 'youtube');
    assert.deepEqual(links?.[0]?.embed, {
      kind: 'youtube',
      videoId: 'dQw4w9WgXcQ',
    });
    assert.ok(links?.[0]?.addedAt);
  });

  it('says why a link was not added and leaves the track alone', async () => {
    const repository = await setUp();

    await repository.addOriginalLink(OWNER_ID, source.id, { url: YOUTUBE_URL });

    const duplicate = await repository.addOriginalLink(OWNER_ID, source.id, {
      url: YOUTUBE_URL,
    });
    const refused = await repository.addOriginalLink(OWNER_ID, source.id, {
      url: 'not a link',
    });

    assert.equal(duplicate.status, 'duplicate');
    assert.equal(refused.status, 'refused');
    assert.equal((await readLinks(repository))?.length, 1);
  });

  it('stops at the cap', async () => {
    const repository = await setUp();

    for (let index = 0; index < MAX_ORIGINAL_RECORDING_LINKS; index += 1) {
      await repository.addOriginalLink(OWNER_ID, source.id, {
        url: `https://example.com/recording-${index}`,
      });
    }

    const full = await repository.addOriginalLink(OWNER_ID, source.id, {
      url: 'https://example.com/one-more',
    });

    assert.equal(full.status, 'full');
    assert.equal(
      (await readLinks(repository))?.length,
      MAX_ORIGINAL_RECORDING_LINKS,
    );
  });

  it('renames a link and keeps the old name for a blank label', async () => {
    const repository = await setUp();

    await repository.addOriginalLink(OWNER_ID, source.id, { url: YOUTUBE_URL });
    const id = (await readLinks(repository))?.[0]?.id ?? '';

    await repository.renameOriginalLink(
      OWNER_ID,
      source.id,
      id,
      '  Live   take ',
    );
    assert.equal((await readLinks(repository))?.[0]?.label, 'Live take');

    await repository.renameOriginalLink(OWNER_ID, source.id, id, '   ');
    assert.equal((await readLinks(repository))?.[0]?.label, 'Live take');
  });

  it('removes the field once the last link is removed', async () => {
    const repository = await setUp();

    await repository.addOriginalLink(OWNER_ID, source.id, { url: YOUTUBE_URL });
    const id = (await readLinks(repository))?.[0]?.id ?? '';

    await repository.removeOriginalLink(OWNER_ID, source.id, id);

    const [read] = await repository.listSources(OWNER_ID);

    assert.equal('originalLinks' in (read ?? {}), false);
  });

  it('leaves the library alone for an unknown track id', async () => {
    const repository = await setUp();
    const before = await repository.listSources(OWNER_ID);

    const outcome = await repository.addOriginalLink(OWNER_ID, 'nope', {
      url: YOUTUBE_URL,
    });

    assert.equal(outcome.status, 'refused');
    assert.deepEqual(await repository.listSources(OWNER_ID), before);
  });
});
