/// <reference types="node" />

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import AsyncStorage, {
  type AsyncStorageStatic,
} from '@react-native-async-storage/async-storage';
import { createElement } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { useLibraryFiles } from './use-library-files.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const mutableAsyncStorage = AsyncStorage as unknown as AsyncStorageStatic;
const ORIGINAL_ASYNC_STORAGE = {
  getItem: mutableAsyncStorage.getItem,
  removeItem: mutableAsyncStorage.removeItem,
  setItem: mutableAsyncStorage.setItem,
};

// The hook reads the tree through a module-level repository, so the
// AsyncStorage functions are swapped for an in-memory store.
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

// Stable inputs, so the hook does not re-read the tree on every render.
const HOOK_OPTIONS = {
  refreshSavedLoops: async () => undefined,
  refreshSavedPlaylists: async () => undefined,
  refreshSavedSources: async () => undefined,
  savedLoops: [],
  savedPlaylists: [],
  savedSources: [],
};

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const renderHarness = async () => {
  const box: { current: ReturnType<typeof useLibraryFiles> | null } = {
    current: null,
  };
  const Harness = () => {
    box.current = useLibraryFiles(HOOK_OPTIONS);
    return null;
  };
  let renderer!: ReactTestRenderer;

  await act(async () => {
    renderer = create(createElement(Harness));
  });
  await act(async () => {
    await flush();
  });

  const files = () => {
    assert.ok(box.current, 'Expected the hook to render');
    return box.current;
  };

  return { files, renderer };
};

describe('useLibraryFiles: the folder saves from Add go into', () => {
  beforeEach(installMemoryAsyncStorage);
  afterEach(() => {
    mutableAsyncStorage.getItem = ORIGINAL_ASYNC_STORAGE.getItem;
    mutableAsyncStorage.removeItem = ORIGINAL_ASYNC_STORAGE.removeItem;
    mutableAsyncStorage.setItem = ORIGINAL_ASYNC_STORAGE.setItem;
  });

  it('stages a named folder, then hands it over once and forgets it', async () => {
    const { files, renderer } = await renderHarness();

    assert.equal(files().pendingDriveImportFolderId, null);

    await act(async () => {
      files().stageDriveImportForFolder('folder:spring');
    });
    assert.equal(files().pendingDriveImportFolderId, 'folder:spring');
    assert.equal(files().getPendingDriveImportFolderId(), 'folder:spring');

    let consumed: string | null = null;

    await act(async () => {
      consumed = files().consumePendingDriveImportFolderId();
    });
    assert.equal(consumed, 'folder:spring');
    assert.equal(files().pendingDriveImportFolderId, null);
    assert.equal(files().getPendingDriveImportFolderId(), null);

    await act(async () => {
      consumed = files().consumePendingDriveImportFolderId();
    });
    assert.equal(consumed, null);

    renderer.unmount();
  });

  it('reads the staged folder right away, before the next render', async () => {
    const { files, renderer } = await renderHarness();
    let readInSameTick: string | null = null;

    await act(async () => {
      const current = files();

      current.stageDriveImportForFolder('folder:spring');
      readInSameTick = current.getPendingDriveImportFolderId();
    });
    assert.equal(readInSameTick, 'folder:spring');

    renderer.unmount();
  });

  it('clears a staged folder', async () => {
    const { files, renderer } = await renderHarness();

    await act(async () => {
      files().stageDriveImportForFolder('folder:spring');
    });
    await act(async () => {
      files().clearPendingDriveImportFolderId();
    });
    assert.equal(files().pendingDriveImportFolderId, null);
    assert.equal(files().getPendingDriveImportFolderId(), null);

    renderer.unmount();
  });

  it('stages the open Files folder, or the top level when none is open', async () => {
    const { files, renderer } = await renderHarness();
    const rootFolderId = files().rootFolderId;

    assert.ok(rootFolderId, 'Expected the tree to load');

    await act(async () => {
      files().stageDriveImportForCurrentFolder();
    });
    assert.equal(files().pendingDriveImportFolderId, rootFolderId);

    let springFolderId: string | undefined;

    await act(async () => {
      springFolderId = (await files().createFolder('Spring')).createdFolderId;
    });
    assert.ok(springFolderId, 'Expected the Spring folder to be created');

    await act(async () => {
      files().openFolder(springFolderId as string);
    });
    await act(async () => {
      files().stageDriveImportForCurrentFolder();
    });
    assert.equal(files().pendingDriveImportFolderId, springFolderId);

    renderer.unmount();
  });

  it('lets a named folder replace one staged earlier', async () => {
    const { files, renderer } = await renderHarness();

    await act(async () => {
      files().stageDriveImportForCurrentFolder();
    });
    await act(async () => {
      files().stageDriveImportForFolder('folder:spring');
    });
    assert.equal(files().getPendingDriveImportFolderId(), 'folder:spring');

    renderer.unmount();
  });
});
