import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { getRecentDestinationsKey } from '../../components/folder-browser/model/recent-destinations-store';
import { restoreLastDriveExportFolder } from './last-drive-export-folder';

// Device storage needs a browser `window` under node; a map stands in.
const createMemoryStorage = (initial: Record<string, string>) => {
  const values = new Map(Object.entries(initial));

  return {
    getItem: async (key: string) => values.get(key) ?? null,
    removeItem: async (key: string) => {
      values.delete(key);
    },
    setItem: async (key: string, value: string) => {
      values.set(key, value);
    },
  };
};

describe('restoreLastDriveExportFolder', () => {
  it('starts an export on the latest export folder', async () => {
    const storage = createMemoryStorage({
      [getRecentDestinationsKey('drive-export')]: JSON.stringify([
        {
          path: [
            { id: 'root', name: 'My Drive', rootId: 'root' },
            { id: 'rec', name: 'Choir Recordings', rootId: 'root' },
          ],
        },
      ]),
    });

    assert.deepEqual(await restoreLastDriveExportFolder(storage), {
      folderId: 'rec',
      folderName: 'Choir Recordings',
    });
  });

  it('carries over the folder the old export setting remembered', async () => {
    const storage = createMemoryStorage({
      'choirlms.recording-export.folder': JSON.stringify({
        path: [{ id: 'old', name: 'Old exports' }],
        rootKind: 'my-drive',
      }),
    });

    assert.deepEqual(await restoreLastDriveExportFolder(storage), {
      folderId: 'old',
      folderName: 'Old exports',
    });
  });

  it('has no folder before the first export', async () => {
    assert.equal(
      await restoreLastDriveExportFolder(createMemoryStorage({})),
      undefined,
    );
  });
});
