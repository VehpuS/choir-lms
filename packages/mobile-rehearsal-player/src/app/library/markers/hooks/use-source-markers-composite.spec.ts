/// <reference types="node" />

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { listStoredComposites } from '@org/audio-library-runtime';
import AsyncStorage, {
  type AsyncStorageStatic,
} from '@react-native-async-storage/async-storage';
import { createElement } from 'react';
import { act, create } from 'react-test-renderer';

import { useCompositeOwnerSources } from '../../composite/owner/use-composite-owner-sources.js';
import { getCompositeStore } from '../../composite/store/composite-store-instance.js';
import { useSavedRehearsalLibrary } from '../../saved-rehearsal-library/use-saved-rehearsal-library.js';
import { useSourceMarkers } from './use-source-markers.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// Markers on a composite (composite-loops-and-markers 4.1): saved on the
// composite through its store, never copied to its stems.

const mutableAsyncStorage = AsyncStorage as unknown as AsyncStorageStatic;
const ORIGINAL_ASYNC_STORAGE = {
  getItem: mutableAsyncStorage.getItem,
  removeItem: mutableAsyncStorage.removeItem,
  setItem: mutableAsyncStorage.setItem,
};

const installMemoryAsyncStorage = () => {
  const store = new Map<string, string>();

  mutableAsyncStorage.getItem = async (key: string) => store.get(key) ?? null;
  mutableAsyncStorage.removeItem = async (key: string) => {
    store.delete(key);
  };
  mutableAsyncStorage.setItem = async (key: string, value: string) => {
    store.set(key, value);
  };
};

const track = (id: string) => ({
  id: `drive:${id}`,
  provider: 'google-drive' as const,
  driveFileId: id,
  name: `${id}.mp3`,
  mimeType: 'audio/mpeg',
  durationMs: 120_000,
  createdAt: '2026-12-18T10:00:00.000Z',
  availability: { status: 'available' as const },
});
const SOPRANO = track('soprano');
const BASS = track('bass');

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('useSourceMarkers on a composite', () => {
  beforeEach(installMemoryAsyncStorage);
  afterEach(() => {
    mutableAsyncStorage.getItem = ORIGINAL_ASYNC_STORAGE.getItem;
    mutableAsyncStorage.removeItem = ORIGINAL_ASYNC_STORAGE.removeItem;
    mutableAsyncStorage.setItem = ORIGINAL_ASYNC_STORAGE.setItem;
  });

  it('saves a marker at 0:42 on the composite and leaves its stems alone', async () => {
    const box: {
      current: {
        library: ReturnType<typeof useSavedRehearsalLibrary>;
        markers: ReturnType<typeof useSourceMarkers>;
      } | null;
    } = { current: null };
    const Harness = () => {
      const library = useSavedRehearsalLibrary();
      const ownerSources = useCompositeOwnerSources(library.savedSources);
      const markers = useSourceMarkers({
        canMutateLibrary: library.canMutateLibrary,
        refreshSources: library.refreshSources,
        savedLoops: [],
        savedSources: ownerSources,
      });

      box.current = { library, markers };
      return null;
    };

    await act(async () => {
      create(createElement(Harness));
    });
    await act(async () => {
      await flush();
      await box.current?.library.saveSource(SOPRANO);
      await box.current?.library.saveSource(BASS);
    });

    const composite = await getCompositeStore().create({
      name: 'Ubi caritas',
      stems: [
        { trackId: SOPRANO.id, name: 'Soprano' },
        { trackId: BASS.id, name: 'Bass' },
      ],
    });

    assert.ok(composite);
    await act(async () => {
      await flush();
    });

    const compositeItem = {
      id: `composite:${composite.id}`,
      sourceId: composite.id,
    };
    const loopItem = { id: 'loop-on-mix', sourceId: composite.id };

    await act(async () => {
      const added = await box.current?.markers.addMarker(compositeItem, {
        positionMs: 42_000,
      });

      assert.equal(added?.status, 'ok');
      await box.current?.markers.addMarker(loopItem, { positionMs: 500_000 });
    });

    const stored = (await listStoredComposites('local-device-user')).find(
      ({ id }) => id === composite.id,
    );

    assert.deepEqual(
      stored?.markers?.map(({ positionMs }) => positionMs),
      [42_000, 120_000],
    );
    assert.deepEqual(
      box.current?.markers
        .markersFor(compositeItem)
        .explicit.map(({ name }) => name),
      ['Marker 1', 'Marker 2'],
    );
    assert.deepEqual(box.current?.markers.markersFor(SOPRANO).explicit, []);
  });
});
