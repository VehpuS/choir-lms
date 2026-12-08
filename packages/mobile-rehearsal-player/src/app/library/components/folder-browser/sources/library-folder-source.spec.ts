import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  RehearsalLibraryFileTree,
  RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

import type { FolderBrowserEntry } from '../model/types';
import {
  createLibraryFolderSource,
  type LibraryFolderSourceItem,
} from './library-folder-source';

const ROOT_ID = 'root';

const folder = (
  id: string,
  name: string,
  parentFolderId: string | null,
): RehearsalLibraryFolderNode => ({
  createdAt: '2026-12-08T00:00:00.000Z',
  id,
  name,
  parentFolderId,
});

// Library / Choir / Spring / Altos, Library / Archive / Altos, Library / Basses
const TREE: RehearsalLibraryFileTree = {
  fileLinks: [],
  folders: [
    folder(ROOT_ID, 'Library', null),
    folder('choir', 'Choir', ROOT_ID),
    folder('spring', 'Spring', 'choir'),
    folder('spring-altos', 'Altos', 'spring'),
    folder('archive', 'Archive', ROOT_ID),
    folder('archive-altos', 'Altos', 'archive'),
    folder('basses', 'Basses', ROOT_ID),
  ],
  rootFolderId: ROOT_ID,
  version: 1,
};

const ITEMS: Record<string, LibraryFolderSourceItem<string>[]> = {
  [ROOT_ID]: [{ id: 'ave', item: 'ave', name: 'Ave verum' }],
  spring: [{ id: 'locus', item: 'locus', name: 'Locus iste — alto' }],
};

const at = (id: string, name = id) => ({ id, name, rootId: ROOT_ID });
const signal = new AbortController().signal;

const names = (entries: readonly FolderBrowserEntry<unknown>[]) =>
  entries.map(({ kind, name }) => `${kind}:${name}`);

describe('createLibraryFolderSource', () => {
  it('has the library root as its one root', () => {
    const source = createLibraryFolderSource({ tree: TREE });

    assert.deepEqual(source.roots, [at(ROOT_ID, 'Library')]);
  });

  it('lists subfolders by name, then the caller’s items in its order', async () => {
    const source = createLibraryFolderSource({
      listItems: (folderId) => ITEMS[folderId] ?? [],
      tree: TREE,
    });

    const page = await source.list(at(ROOT_ID), { signal });

    assert.deepEqual(names(page.entries), [
      'folder:Archive',
      'folder:Basses',
      'folder:Choir',
      'item:Ave verum',
    ]);
    assert.equal(page.nextToken, undefined);
  });

  it('lists folders only without an item lister', async () => {
    const source = createLibraryFolderSource({ tree: TREE });

    assert.deepEqual(
      names((await source.list(at('spring'), { signal })).entries),
      ['folder:Altos'],
    );
  });

  it('fails a listing for a folder that was removed', async () => {
    const source = createLibraryFolderSource({ tree: TREE });

    await assert.rejects(source.list(at('gone'), { signal }));
    assert.equal(source.classifyFailure(new Error('x')), 'unavailable');
  });

  it('finds a folder’s path from the root', async () => {
    const source = createLibraryFolderSource({ tree: TREE });

    assert.deepEqual(
      (await source.pathTo('spring-altos')).map(({ name }) => name),
      ['Library', 'Choir', 'Spring', 'Altos'],
    );
    assert.deepEqual(await source.pathTo('gone'), []);
  });

  describe('search', () => {
    const source = createLibraryFolderSource({
      listItems: (folderId) => ITEMS[folderId] ?? [],
      tree: TREE,
    });

    it('matches folders and items everywhere, with each one’s folder path as meta', async () => {
      const result = await source.search?.('alt', 'everywhere', signal);

      assert.deepEqual(
        result?.entries.map(({ meta, name }) => [name, meta?.[0]]),
        [
          ['Altos', 'Library / Choir / Spring'],
          ['Altos', 'Library / Archive'],
          ['Locus iste — alto', 'Library / Choir / Spring'],
        ],
      );
      assert.equal(result?.isIncomplete, false);
    });

    it('searches only inside a folder and its subfolders when scoped', async () => {
      const result = await source.search?.('alt', at('choir'), signal);

      assert.deepEqual(
        result?.entries.map(({ meta, name }) => [name, meta?.[0]]),
        [
          ['Altos', 'Library / Choir / Spring'],
          ['Locus iste — alto', 'Library / Choir / Spring'],
        ],
      );
    });

    it('ignores case and returns nothing for a blank query', async () => {
      assert.equal(
        (await source.search?.('BASS', 'everywhere', signal))?.entries.length,
        1,
      );
      assert.deepEqual(
        (await source.search?.('  ', 'everywhere', signal))?.entries,
        [],
      );
    });
  });

  describe('createFolder', () => {
    it('is not offered without a create operation', () => {
      assert.equal(
        createLibraryFolderSource({ tree: TREE }).createFolder,
        undefined,
      );
    });

    it('creates inside the shown folder and returns the new location', async () => {
      const calls: [string, string][] = [];
      const source = createLibraryFolderSource({
        createFolder: async (parentFolderId, name) => {
          calls.push([parentFolderId, name]);

          return { createdFolderId: 'new', didComplete: true, issue: null };
        },
        tree: TREE,
      });

      const result = await source.createFolder?.(at('spring'), ' Concert ');

      assert.deepEqual(calls, [['spring', ' Concert ']]);
      assert.deepEqual(result, {
        location: { id: 'new', name: 'Concert', rootId: ROOT_ID },
        status: 'created',
      });
    });

    it('reports a name clash with the suggested name', async () => {
      const source = createLibraryFolderSource({
        createFolder: async () => ({
          didComplete: false,
          issue: {
            message:
              'An item named "Altos" already exists in the target folder.',
            recovery: { suggestedName: 'Altos Copy' },
            title: 'Could not create folder',
          },
        }),
        tree: TREE,
      });

      assert.deepEqual(await source.createFolder?.(at('spring'), 'Altos'), {
        issue: {
          message: 'An item named "Altos" already exists in the target folder.',
          suggestedName: 'Altos Copy',
          title: 'Could not create folder',
        },
        status: 'failed',
      });
    });
  });
});
