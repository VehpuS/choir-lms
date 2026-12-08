/// <reference types="node" />

// Shared harness for the `useSavedRehearsalLibrary` hook specs.
import AsyncStorage, {
  type AsyncStorageStatic,
} from '@react-native-async-storage/async-storage';
import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model.js';
import { useSavedRehearsalLibrary } from './use-saved-rehearsal-library.js';

// Tells React this environment intentionally drives updates through
// act(...), since nothing else here (no Jest) sets this for us.
(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

export const SAVED_SOURCE: DriveLibrarySource = {
  id: 'drive:warmup-track',
  provider: 'google-drive',
  driveFileId: 'warmup-track',
  name: 'Warmup.mp3',
  mimeType: 'audio/mpeg',
  extension: 'mp3',
  durationMs: 92000,
  createdAt: '2026-05-10T10:00:00.000Z',
  availability: {
    status: 'available',
  },
};

// `useSavedRehearsalLibrary` talks to a module-level
// `AsyncStoragePracticeRepository` singleton rather than an injected one, so
// exercising `saveSource`/`persistSource` for real means swapping the
// underlying `@react-native-async-storage/async-storage` functions for an
// in-memory store, the same approach `rehearsal-playback.spec.ts` uses in
// `audio-library-runtime`.
const mutableAsyncStorage = AsyncStorage as unknown as AsyncStorageStatic;

const ORIGINAL_ASYNC_STORAGE = {
  getItem: mutableAsyncStorage.getItem,
  removeItem: mutableAsyncStorage.removeItem,
  setItem: mutableAsyncStorage.setItem,
};

export const installMemoryAsyncStorage = () => {
  const store = new Map<string, string>();

  mutableAsyncStorage.getItem = async (key: string) => store.get(key) ?? null;
  mutableAsyncStorage.removeItem = async (key: string) => {
    store.delete(key);
  };
  mutableAsyncStorage.setItem = async (key: string, value: string) => {
    store.set(key, value);
  };
};

export const restoreAsyncStorage = () => {
  mutableAsyncStorage.getItem = ORIGINAL_ASYNC_STORAGE.getItem;
  mutableAsyncStorage.removeItem = ORIGINAL_ASYNC_STORAGE.removeItem;
  mutableAsyncStorage.setItem = ORIGINAL_ASYNC_STORAGE.setItem;
};

type SavedRehearsalLibraryHookResult = ReturnType<
  typeof useSavedRehearsalLibrary
>;

export const waitForMicrotaskFlush = async () => {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, 0);
  });
};

export const renderSavedRehearsalLibraryHook = async () => {
  const hookResultBox: { current: SavedRehearsalLibraryHookResult | null } = {
    current: null,
  };

  const Harness = () => {
    hookResultBox.current = useSavedRehearsalLibrary();
    return null;
  };

  let renderer!: ReactTestRenderer;

  await act(async () => {
    renderer = create(createElement(Harness));
  });

  // Flush the async bootstrap load (storage probe + listSources) the hook
  // kicks off in its mount effect before any assertions run.
  await act(async () => {
    await waitForMicrotaskFlush();
  });

  return { hookResultBox, renderer };
};
