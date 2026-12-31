import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { describeImportFolderNote } from './bundle-destination-picker-sheet';
import { createFakeDependencies, ROOT } from './bundle-test-support';
import { createDestinationFolder } from './create-destination-folder';

describe('createDestinationFolder', () => {
  it('makes the folder, returns the library with it and reloads the screens', async () => {
    const { calls, deps } = createFakeDependencies();
    const result = await createDestinationFolder(deps, ROOT, ' Concerts ');

    assert.equal(result.status, 'created');

    if (result.status !== 'created') {
      return;
    }

    const created = result.library.tree.folders.find(
      ({ id }) => id === result.folderId,
    );

    assert.equal(created?.name, 'Concerts');
    assert.equal(created?.parentFolderId, ROOT);
    assert.equal(calls.changed, 1);
  });

  it('offers another name when the folder already holds that one', async () => {
    const { calls, deps } = createFakeDependencies();
    const result = await createDestinationFolder(deps, ROOT, 'Messiah');

    assert.equal(result.status, 'failed');
    assert.equal(
      result.status === 'failed' ? result.issue.recovery?.suggestedName : null,
      'Messiah Copy',
    );
    assert.equal(calls.changed, 0);
  });

  it('keeps the folder when a screen fails to reload', async () => {
    const { deps } = createFakeDependencies();

    deps.library.onLibraryChanged = async () => {
      throw new Error('not reloaded');
    };

    const result = await createDestinationFolder(deps, ROOT, 'Concerts');

    assert.equal(result.status, 'created');
  });
});

describe('describeImportFolderNote', () => {
  it("names the import's own folder", () => {
    assert.match(
      describeImportFolderNote('Imported Spring concert 2026-12-29'),
      /in its own folder here, “Imported Spring concert 2026-12-29”/,
    );
  });
});
