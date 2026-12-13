/// <reference types="node" />

import type { RehearsalLibraryFolderNode } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveStagedDestinationPath } from './staged-destination-path.js';

const folder = (
  id: string,
  parentFolderId: string | null,
): RehearsalLibraryFolderNode =>
  ({ id, name: id, parentFolderId }) as RehearsalLibraryFolderNode;

const foldersById = new Map([
  ['root', folder('root', null)],
  ['altos', folder('altos', 'root')],
  ['mass', folder('mass', 'altos')],
]);

describe('resolveStagedDestinationPath', () => {
  it('opens at the staged folder with its ancestors', () => {
    const path = resolveStagedDestinationPath({
      foldersById,
      rootId: 'library',
      stagedFolderId: 'mass',
    });

    assert.deepEqual(
      path?.map(({ id }) => id),
      ['root', 'altos', 'mass'],
    );
    assert.ok(path?.every(({ rootId }) => rootId === 'library'));
  });

  it('leaves the picker on its last destination when nothing is staged', () => {
    assert.equal(
      resolveStagedDestinationPath({
        foldersById,
        rootId: 'library',
        stagedFolderId: null,
      }),
      undefined,
    );
  });

  it('ignores a staged folder that no longer exists', () => {
    assert.equal(
      resolveStagedDestinationPath({
        foldersById,
        rootId: 'library',
        stagedFolderId: 'deleted',
      }),
      undefined,
    );
  });
});
