/// <reference types="node" />

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { AsyncStoragePracticeRepository } from '@org/audio-library-runtime';
import { act } from 'react-test-renderer';

import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../storage/local-library-storage.js';
import {
  installMemoryAsyncStorage,
  renderSavedRehearsalLibraryHook,
  restoreAsyncStorage,
  SAVED_SOURCE,
} from './saved-rehearsal-library-hook-harness.js';

// Saving into a folder (Add opened from Files, `Save to…`).
describe('useSavedRehearsalLibrary -> saveSource into a folder', () => {
  beforeEach(() => {
    installMemoryAsyncStorage();
  });

  afterEach(() => {
    restoreAsyncStorage();
  });

  it('files a source saved into a folder in that folder only, not at the root', async () => {
    const repository = new AsyncStoragePracticeRepository();
    const { rootFolderId } = await repository.listLibraryFileTree(
      LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
    );

    await repository.saveLibraryFolderNode(LOCAL_REHEARSAL_LIBRARY_OWNER_ID, {
      createdAt: '2026-01-01T00:00:00.000Z',
      id: 'concerts',
      name: 'Concerts',
      parentFolderId: rootFolderId,
    });
    const { hookResultBox, renderer } = await renderSavedRehearsalLibraryHook();

    await act(async () => {
      await hookResultBox.current?.saveSource(SAVED_SOURCE, 'concerts');
    });

    const { fileLinks } = await repository.listLibraryFileTree(
      LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
    );

    assert.deepEqual(
      fileLinks
        .filter((link) => link.entityId === SAVED_SOURCE.id)
        .map((link) => link.parentFolderId),
      ['concerts'],
    );

    act(() => {
      renderer.unmount();
    });
  });
});
