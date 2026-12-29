import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildLibraryBundle } from '@org/audio-library-runtime';

import {
  AT,
  createFakeDependencies,
  libraryInput,
} from './bundle-test-support';
import { buildImportPreview, runImport } from './import-bundle';
import { readDeviceBundle } from './read-bundle';

const ownBundle = () => {
  const { bundle } = buildLibraryBundle({
    input: libraryInput(),
    scope: { kind: 'library' },
    author: { name: 'Dana' },
    createdAt: AT,
  });

  return bundle;
};

describe('a file from this device', () => {
  const fileOf = (text: string) => ({
    name: 'choir-lms-share-Spring.json',
    read: async () => new TextEncoder().encode(text),
  });

  it('is read like one from Drive, and never as the user’s own backup', async () => {
    const read = await readDeviceBundle(fileOf(JSON.stringify(ownBundle())));

    assert.equal(read.status, 'ok');
    assert.equal(read.status === 'ok' && read.isOwn, false);
    assert.equal(
      read.status === 'ok' && read.bundleName,
      'choir-lms-share-Spring.json',
    );
  });

  it('is refused when it is some other file, and reported when it cannot be read', async () => {
    const other = await readDeviceBundle(fileOf('{"name":"not a library"}'));
    const broken = await readDeviceBundle({
      name: 'gone.json',
      read: async () => {
        throw new Error('gone');
      },
    });

    assert.equal(other.status, 'refused');
    assert.deepEqual(broken, { status: 'unreadable' });
  });

  it('goes no further once cancelled', async () => {
    const controller = new AbortController();
    const cancelled = controller.signal;
    const { deps } = createFakeDependencies();
    const text = JSON.stringify(ownBundle());

    controller.abort();

    assert.deepEqual(await readDeviceBundle(fileOf(text), cancelled), {
      status: 'cancelled',
    });
    assert.deepEqual(
      await buildImportPreview(
        { ...deps, drive: null },
        {
          bundle: ownBundle(),
          bundleName: 'b.json',
          droppedTotal: 0,
          droppedDetails: 0,
          signal: cancelled,
        },
      ),
      { status: 'cancelled' },
    );
  });

  it('is previewed and added without a Drive session, its Drive files unchecked', async () => {
    const { deps, calls } = createFakeDependencies({
      input: { ...libraryInput(), sources: [], loops: [] },
    });
    const withoutDrive = { ...deps, drive: null };
    const preview = await buildImportPreview(withoutDrive, {
      bundle: ownBundle(),
      bundleName: 'b.json',
      droppedTotal: 0,
      droppedDetails: 0,
    });

    assert.equal('plan' in preview && preview.uncheckedFileCount, 2);
    assert.equal('plan' in preview && preview.needsAccessDriveFileIds.size, 0);

    const run = await runImport(withoutDrive, {
      preview: preview as Exclude<typeof preview, { status: 'cancelled' }>,
      destinationFolderId: 'folder:messiah',
      restoreRecordings: true,
    });

    assert.equal(run.status === 'done' && run.result.status, 'completed');
    assert.equal(run.status === 'done' && run.recordings, null);
    assert.equal(calls.tree.length, 1);
  });
});
