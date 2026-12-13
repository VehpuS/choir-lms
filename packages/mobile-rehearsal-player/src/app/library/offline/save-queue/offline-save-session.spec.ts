import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveAudioSource } from '@org/audio-library-models';

import { createOfflineSaveSession } from './offline-save-session.js';
import { createSaveJobKeeper } from './save-job-keeper.js';
import type { SaveJobKeeper } from './save-job-keeper.js';
import { readSaveJob, writeSaveJob } from './save-job-record.js';
import { startSourceSave, toSourceSaveFile } from './source-save.js';

const source = (driveFileId: string) =>
  ({
    driveFileId,
    id: `source-${driveFileId}`,
    name: `${driveFileId}.mp3`,
    sizeBytes: 100,
  }) as DriveAudioSource;

const memoryStorage = () => {
  const items = new Map<string, string>();

  return {
    getItem: (key: string) => items.get(key) ?? null,
    removeItem: (key: string) => {
      items.delete(key);
    },
    setItem: (key: string, value: string) => {
      items.set(key, value);
    },
  };
};

const keeperOn = (
  storage: ReturnType<typeof memoryStorage>,
  ownerId = 'tab-2',
  nowMs = 100_000,
) =>
  createSaveJobKeeper({
    clearInterval: () => undefined,
    now: () => nowMs,
    ownerId,
    setInterval: () => 'interval',
    storage,
  });

const setUp = (keeper?: SaveJobKeeper) => {
  const releases: (() => void)[] = [];
  const kept: string[] = [];
  const partialClears: number[] = [];
  const session = createOfflineSaveSession({
    keeper,
    partials: {
      clear: async () => {
        partialClears.push(Date.now());
      },
    },
  });

  session.configure({
    startSave: (sources, startOptions) =>
      startSourceSave(
        sources,
        {
          getAccessToken: () => 'token',
          isStored: () => false,
          keepSource: (keptSource) =>
            new Promise((resolve) => {
              releases.push(() => {
                kept.push(keptSource.driveFileId);
                resolve('kept');
              });
            }),
        },
        startOptions,
      ),
    toFile: (each) => toSourceSaveFile(each, () => false),
  });

  const releaseAll = async () => {
    while (session.getState().queue) {
      releases.splice(0).forEach((release) => {
        release();
      });
      await new Promise((resolve) => setTimeout(resolve, 5));
    }
  };

  return { kept, partialClears, releaseAll, session };
};

describe('the app-wide offline save', () => {
  it('lets a later keep join the running save, once per file', async () => {
    const { kept, releaseAll, session } = setUp();
    const first = session.keep([source('a'), source('b')], { openView: true });
    const second = session.keep([source('b'), source('c')], {
      openView: false,
    });

    assert.equal(first?.joined, false);
    assert.equal(second?.joined, true);
    assert.equal(second?.added, 1);
    assert.equal(session.getState().isViewOpen, true);
    assert.equal(session.isSaving('c'), true);

    await releaseAll();

    assert.deepEqual([...kept].sort(), ['a', 'b', 'c']);
    assert.equal(session.getState().finish?.files.kept, 3);
    session.dismissFinish();
    assert.equal(session.getState().finish, null);
  });

  it('hides and reopens the view while the save goes on', async () => {
    const { releaseAll, session } = setUp();

    session.keep([source('a')], { openView: true });
    session.hideView();
    assert.equal(session.getState().isViewOpen, false);
    assert.notEqual(session.getState().queue, null);
    session.openView();
    assert.equal(session.getState().isViewOpen, true);

    await releaseAll();
    assert.equal(session.getState().isViewOpen, false);
  });

  it('drops part-way files once the save ends or is forgotten', async () => {
    const { partialClears, releaseAll, session } = setUp();

    session.keep([source('a')], { openView: false });
    session.pauseSave();
    assert.equal(partialClears.length, 0, 'a paused save keeps its parts');
    session.resumeSave();
    await releaseAll();
    assert.equal(partialClears.length, 1);

    session.keep([source('b')], { openView: false });
    session.discard();
    assert.ok(partialClears.length >= 2);
  });

  it('reports no finish for a save nobody asked to watch', async () => {
    const { releaseAll, session } = setUp();

    session.keep([source('a')], { openView: false });
    await releaseAll();

    assert.equal(session.getState().finish, null);
  });

  it('takes a waiting file out of the save', async () => {
    const { kept, releaseAll, session } = setUp();

    session.keep([source('a'), source('b'), source('c'), source('d')], {
      openView: false,
    });
    assert.equal(session.cancel('d'), true);
    assert.equal(session.isSaving('d'), false);

    await releaseAll();
    assert.deepEqual([...kept].sort(), ['a', 'b', 'c']);
  });

  it('starts nothing before the app has set it up', () => {
    assert.equal(
      createOfflineSaveSession().keep([source('a')], { openView: true }),
      null,
    );
  });

  it('picks up an unfinished save, leaving out files no longer in the library', async () => {
    const storage = memoryStorage();

    writeSaveJob(storage, {
      carried: {
        failures: [],
        kept: 4,
        keptBytes: 400,
        scoresSkippedFileIds: [],
      },
      files: [
        { driveFileId: 'a', name: 'a.mp3' },
        { driveFileId: 'gone', name: 'gone.mp3' },
      ],
      heartbeatAt: 0,
      isPausedByUser: false,
      ownerId: 'tab-1',
      version: 1,
    });

    const { kept, releaseAll, session } = setUp(keeperOn(storage));
    const outcome = session.restoreUnfinished((driveFileId) =>
      driveFileId === 'a' ? source('a') : undefined,
    );

    assert.equal(outcome, 'resumed');
    assert.equal(session.getState().resumed, true);
    assert.equal(session.getState().isViewOpen, false);
    assert.equal(session.getState().queue?.getSnapshot().files.total, 5);
    assert.equal(readSaveJob(storage)?.ownerId, 'tab-2');

    await releaseAll();
    assert.deepEqual(kept, ['a']);
    assert.equal(session.getState().finish?.files.kept, 5);
    assert.equal(readSaveJob(storage), null);
  });

  it('keeps a held save held, and leaves one another tab runs alone', () => {
    const storage = memoryStorage();
    const record = {
      carried: {
        failures: [],
        kept: 0,
        keptBytes: 0,
        scoresSkippedFileIds: [],
      },
      files: [{ driveFileId: 'a', name: 'a.mp3' }],
      heartbeatAt: 99_000,
      isPausedByUser: true,
      ownerId: 'tab-1',
      version: 1 as const,
    };

    writeSaveJob(storage, record);

    const busy = setUp(keeperOn(storage));

    assert.equal(
      busy.session.restoreUnfinished(() => source('a')),
      'busy',
    );

    writeSaveJob(storage, { ...record, heartbeatAt: 0 });

    const { session } = setUp(keeperOn(storage));

    assert.equal(
      session.restoreUnfinished(() => source('a')),
      'resumed',
    );
    assert.equal(session.getState().queue?.getSnapshot().pauseReason, 'user');
    session.discard();
    assert.equal(readSaveJob(storage), null);
  });

  it('forgets a save none of whose files are left', () => {
    const storage = memoryStorage();

    writeSaveJob(storage, {
      carried: {
        failures: [],
        kept: 0,
        keptBytes: 0,
        scoresSkippedFileIds: [],
      },
      files: [{ driveFileId: 'gone', name: 'gone.mp3' }],
      heartbeatAt: 0,
      isPausedByUser: false,
      ownerId: 'tab-1',
      version: 1,
    });

    const { session } = setUp(keeperOn(storage));

    assert.equal(
      session.restoreUnfinished(() => undefined),
      'none',
    );
    assert.equal(readSaveJob(storage), null);
  });
});
