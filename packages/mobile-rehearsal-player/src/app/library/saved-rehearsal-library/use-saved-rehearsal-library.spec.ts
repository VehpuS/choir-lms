/// <reference types="node" />

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { AsyncStoragePracticeRepository } from '@org/audio-library-runtime';
import { act } from 'react-test-renderer';

import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model.js';
import {
  installMemoryAsyncStorage,
  renderSavedRehearsalLibraryHook,
  restoreAsyncStorage,
  SAVED_SOURCE,
} from './saved-rehearsal-library-hook-harness.js';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../storage/local-library-storage.js';
import {
  loadSavedRehearsalLibrarySources,
  resolveSavedSourceDurationUpdate,
} from './use-saved-rehearsal-library.js';

describe('loadSavedRehearsalLibrarySources', () => {
  it('returns saved sources on the first successful bootstrap read', async () => {
    const result = await loadSavedRehearsalLibrarySources(
      {
        async listSources() {
          return [SAVED_SOURCE];
        },
      },
      'local-device-user',
    );

    assert.deepEqual(result, [SAVED_SOURCE]);
  });

  it('retries the bootstrap read once before succeeding', async () => {
    let attemptCount = 0;

    const result = await loadSavedRehearsalLibrarySources(
      {
        async listSources() {
          attemptCount += 1;

          if (attemptCount === 1) {
            throw new Error('storage warming up');
          }

          return [SAVED_SOURCE];
        },
      },
      'local-device-user',
    );

    assert.equal(attemptCount, 2);
    assert.deepEqual(result, [SAVED_SOURCE]);
  });

  it('falls back to an empty bootstrap state when setup never succeeds', async () => {
    let attemptCount = 0;

    const result = await loadSavedRehearsalLibrarySources(
      {
        async listSources() {
          attemptCount += 1;
          throw new Error('storage unavailable');
        },
      },
      'local-device-user',
    );

    assert.equal(attemptCount, 2);
    assert.deepEqual(result, []);
  });
});

describe('resolveSavedSourceDurationUpdate', () => {
  it('returns a saved source with a learned duration when metadata was missing', () => {
    assert.deepEqual(
      resolveSavedSourceDurationUpdate(
        [
          {
            ...SAVED_SOURCE,
            durationMs: undefined,
          },
        ],
        SAVED_SOURCE.id,
        93000,
      ),
      {
        ...SAVED_SOURCE,
        durationMs: 93000,
      },
    );
  });

  it('skips updates when the saved source is missing or already has that duration', () => {
    assert.equal(
      resolveSavedSourceDurationUpdate([], SAVED_SOURCE.id, 93000),
      null,
    );
    assert.equal(
      resolveSavedSourceDurationUpdate(
        [
          {
            ...SAVED_SOURCE,
            durationMs: 93000,
          },
        ],
        SAVED_SOURCE.id,
        93000,
      ),
      null,
    );
  });
});

const NEW_TAGS = ['Alto', 'Section leader'];

describe('useSavedRehearsalLibrary -> saveSource', () => {
  beforeEach(() => {
    installMemoryAsyncStorage();
  });

  afterEach(() => {
    restoreAsyncStorage();
  });

  it('calls the repository to persist a saved source and reflects it in hook state', async () => {
    const { hookResultBox, renderer } = await renderSavedRehearsalLibraryHook();

    let didSave = false;

    await act(async () => {
      didSave =
        (await hookResultBox.current?.saveSource(SAVED_SOURCE)) ?? false;
    });

    assert.equal(didSave, true);
    assert.deepEqual(
      hookResultBox.current?.savedSources.map((source) => source.id),
      [SAVED_SOURCE.id],
    );

    const persistedSources =
      await new AsyncStoragePracticeRepository().listSources(
        LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
      );

    assert.deepEqual(
      persistedSources.map((source) => source.id),
      [SAVED_SOURCE.id],
    );

    act(() => {
      renderer.unmount();
    });
  });

  it('persists edited tags and reflects them after the hook reloads from storage', async () => {
    const { hookResultBox, renderer } = await renderSavedRehearsalLibraryHook();

    await act(async () => {
      await hookResultBox.current?.saveSource(SAVED_SOURCE);
    });

    await act(async () => {
      await hookResultBox.current?.saveSource({
        ...SAVED_SOURCE,
        tags: NEW_TAGS,
      });
    });

    assert.deepEqual(
      hookResultBox.current?.savedSources.find(
        (source) => source.id === SAVED_SOURCE.id,
      )?.tags,
      NEW_TAGS,
    );

    act(() => {
      renderer.unmount();
    });

    // Reopening the tag editor reads from a fresh hook mount, matching what
    // the running app does when a user navigates away and back — the exact
    // scenario the audit found broken.
    const reopened = await renderSavedRehearsalLibraryHook();

    assert.deepEqual(
      reopened.hookResultBox.current?.savedSources.find(
        (source) => source.id === SAVED_SOURCE.id,
      )?.tags,
      NEW_TAGS,
    );

    act(() => {
      reopened.renderer.unmount();
    });
  });
});

describe('useSavedRehearsalLibrary -> a removed source stays removed', () => {
  beforeEach(() => {
    installMemoryAsyncStorage();
  });

  afterEach(() => {
    restoreAsyncStorage();
  });

  it('does not bring a source back when a duration resolved against an older snapshot is saved after its removal', async () => {
    const { hookResultBox, renderer } = await renderSavedRehearsalLibraryHook();
    const withoutDuration: DriveLibrarySource = {
      ...SAVED_SOURCE,
      durationMs: undefined,
    };

    await act(async () => {
      await hookResultBox.current?.saveSource(withoutDuration);
    });

    // What a playback or loop-builder callback holds: the hook's functions from
    // the render in which the source was still saved.
    const staleSaveResolvedSourceDuration =
      hookResultBox.current?.saveResolvedSourceDuration;

    await act(async () => {
      await hookResultBox.current?.removeSource(withoutDuration);
    });

    let didSave = true;

    await act(async () => {
      didSave =
        (await staleSaveResolvedSourceDuration?.(withoutDuration.id, 92000)) ??
        true;
    });

    const persistedSources =
      await new AsyncStoragePracticeRepository().listSources(
        LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
      );

    assert.equal(didSave, false);
    assert.deepEqual(persistedSources, []);
    assert.deepEqual(hookResultBox.current?.savedSources, []);

    act(() => {
      renderer.unmount();
    });
  });

  it('still saves a learned duration for a source that is saved', async () => {
    const { hookResultBox, renderer } = await renderSavedRehearsalLibraryHook();
    const withoutDuration: DriveLibrarySource = {
      ...SAVED_SOURCE,
      durationMs: undefined,
    };

    await act(async () => {
      await hookResultBox.current?.saveSource(withoutDuration);
    });
    await act(async () => {
      await hookResultBox.current?.saveResolvedSourceDuration(
        withoutDuration.id,
        92000,
      );
    });

    assert.equal(hookResultBox.current?.savedSources[0]?.durationMs, 92000);

    act(() => {
      renderer.unmount();
    });
  });
});
