import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { RehearsalLibraryFolderNode } from './rehearsal-domain.ts';
import {
  getFolderAncestorPath,
  indexRehearsalLibraryFolders,
  isFolderInsideAny,
} from './rehearsal-library-folders.ts';

const CREATED_AT = '2026-12-07T00:00:00.000Z';

const folder = (
  id: string,
  parentFolderId: string | null,
): RehearsalLibraryFolderNode => ({
  createdAt: CREATED_AT,
  id,
  name: `${id} name`,
  parentFolderId,
});

// root / choir / spring / altos, plus root / archive
const TREE = indexRehearsalLibraryFolders([
  folder('root', null),
  folder('choir', 'root'),
  folder('spring', 'choir'),
  folder('altos', 'spring'),
  folder('archive', 'root'),
]);

const ids = (folders: readonly RehearsalLibraryFolderNode[]) =>
  folders.map(({ id }) => id);

describe('getFolderAncestorPath', () => {
  it('lists the folders from the root down to the folder itself', () => {
    assert.deepEqual(ids(getFolderAncestorPath('altos', TREE)), [
      'root',
      'choir',
      'spring',
      'altos',
    ]);
  });

  it('is only the root for the root', () => {
    assert.deepEqual(ids(getFolderAncestorPath('root', TREE)), ['root']);
  });

  it('is empty for an unknown folder', () => {
    assert.deepEqual(getFolderAncestorPath('missing', TREE), []);
  });

  it('starts at the first known folder when a parent is missing', () => {
    const orphaned = indexRehearsalLibraryFolders([
      folder('spring', 'gone'),
      folder('altos', 'spring'),
    ]);

    assert.deepEqual(ids(getFolderAncestorPath('altos', orphaned)), [
      'spring',
      'altos',
    ]);
  });

  it('walks a parent cycle only once', () => {
    const cyclic = indexRehearsalLibraryFolders([
      folder('a', 'b'),
      folder('b', 'a'),
    ]);

    assert.deepEqual(ids(getFolderAncestorPath('a', cyclic)), ['b', 'a']);
  });
});

describe('isFolderInsideAny', () => {
  it('is true for a folder in the set', () => {
    assert.equal(isFolderInsideAny('spring', new Set(['spring']), TREE), true);
  });

  it('is true for a folder below one in the set', () => {
    assert.equal(isFolderInsideAny('altos', new Set(['choir']), TREE), true);
  });

  it('is false for a parent or a sibling of a folder in the set', () => {
    assert.equal(isFolderInsideAny('choir', new Set(['spring']), TREE), false);
    assert.equal(
      isFolderInsideAny('archive', new Set(['spring']), TREE),
      false,
    );
  });

  it('is false for an empty set or an unknown folder', () => {
    assert.equal(isFolderInsideAny('altos', new Set(), TREE), false);
    assert.equal(isFolderInsideAny('missing', new Set(['root']), TREE), false);
  });
});
