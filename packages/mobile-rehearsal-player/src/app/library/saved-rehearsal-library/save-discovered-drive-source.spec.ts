/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveAudioDiscoveryResult } from '@org/google-drive';

import {
  createAudio,
  DESTINATION_FOLDER_ID,
} from './drive-import-planner-test-fixtures.js';
import { saveDiscoveredDriveSource } from './save-discovered-drive-source.js';

const SOURCE = createAudio(
  'drive-track',
  'Warmup.mp3',
) as DriveAudioDiscoveryResult;

const saveInto = async (pendingFolderId: string | null, didSave = true) => {
  const saves: (string | undefined)[] = [];
  let consumeCount = 0;
  const result = await saveDiscoveredDriveSource({
    consumePendingFolderId() {
      consumeCount += 1;
    },
    getPendingFolderId: () => pendingFolderId,
    rootFolderId: DESTINATION_FOLDER_ID,
    async saveSource(_source, parentFolderId) {
      saves.push(parentFolderId);
      return didSave;
    },
    source: SOURCE,
  });

  return { consumeCount, result, saves };
};

describe('saveDiscoveredDriveSource', () => {
  it('saves straight into the pending folder and then uses it up', async () => {
    assert.deepEqual(await saveInto('nested-folder'), {
      consumeCount: 1,
      result: true,
      saves: ['nested-folder'],
    });
  });

  it('keeps the pending folder when the save fails', async () => {
    assert.deepEqual(await saveInto('nested-folder', false), {
      consumeCount: 0,
      result: false,
      saves: ['nested-folder'],
    });
  });

  it('saves at the root when the pending folder is the root or there is none', async () => {
    assert.deepEqual((await saveInto(DESTINATION_FOLDER_ID)).saves, [
      undefined,
    ]);
    assert.deepEqual((await saveInto(null)).saves, [undefined]);
  });
});
