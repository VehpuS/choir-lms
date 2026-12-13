import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveAudioSource } from '@org/audio-library-models';

import { createOfflineSaveSession } from './offline-save-session.js';
import { startSourceSave, toSourceSaveFile } from './source-save.js';

const source = (driveFileId: string) =>
  ({
    driveFileId,
    id: `source-${driveFileId}`,
    name: `${driveFileId}.mp3`,
    sizeBytes: 100,
  }) as DriveAudioSource;

const setUp = () => {
  const releases: (() => void)[] = [];
  const kept: string[] = [];
  const session = createOfflineSaveSession();

  session.configure({
    startSave: (sources) =>
      startSourceSave(sources, {
        getAccessToken: () => 'token',
        isStored: () => false,
        keepSource: (keptSource) =>
          new Promise((resolve) => {
            releases.push(() => {
              kept.push(keptSource.driveFileId);
              resolve('kept');
            });
          }),
      }),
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

  return { kept, releaseAll, session };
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
});
