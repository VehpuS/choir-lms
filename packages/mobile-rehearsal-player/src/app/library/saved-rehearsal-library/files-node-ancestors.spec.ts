import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { RehearsalLibraryFileTree } from '@org/audio-library-models';

import { getAncestorFolderIds, getNodeParents } from './files-node-ancestors';

const folder = (id: string, parentFolderId: string | null) => ({
  id,
  name: id,
  parentFolderId,
});

const buildTree = (
  folders: ReturnType<typeof folder>[],
  links: { id: string; parentFolderId: string | null }[] = [],
) =>
  ({
    fileLinks: links.map((link) => ({
      ...link,
      entityId: `entity-${link.id}`,
      entityKind: 'track',
    })),
    folders,
  }) as unknown as RehearsalLibraryFileTree;

describe('getAncestorFolderIds', () => {
  it('lists a file link’s folders from its parent up to the root', () => {
    const tree = buildTree(
      [folder('concerts', null), folder('spring', 'concerts')],
      [{ id: 'link-1', parentFolderId: 'spring' }],
    );

    assert.deepEqual(getAncestorFolderIds('link-1', getNodeParents(tree)), [
      'spring',
      'concerts',
    ]);
  });

  it('lists a folder’s parents without the folder itself', () => {
    const tree = buildTree([
      folder('concerts', null),
      folder('spring', 'concerts'),
      folder('week-1', 'spring'),
    ]);

    assert.deepEqual(getAncestorFolderIds('week-1', getNodeParents(tree)), [
      'spring',
      'concerts',
    ]);
  });

  it('has no ancestors at the root or for an unknown node', () => {
    const tree = buildTree(
      [folder('concerts', null)],
      [{ id: 'link-1', parentFolderId: null }],
    );
    const parents = getNodeParents(tree);

    assert.deepEqual(getAncestorFolderIds('concerts', parents), []);
    assert.deepEqual(getAncestorFolderIds('link-1', parents), []);
    assert.deepEqual(getAncestorFolderIds('missing', parents), []);
  });

  it('stops at a loop without counting the node as its own ancestor', () => {
    const tree = buildTree([folder('a', 'b'), folder('b', 'a')]);

    assert.deepEqual(getAncestorFolderIds('a', getNodeParents(tree)), ['b']);
  });
});
