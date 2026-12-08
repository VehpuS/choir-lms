/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createElement } from 'react';
import { act, create } from 'react-test-renderer';

import type { FolderBrowserLocation } from './model/navigation';
import type {
  FolderBrowserEntry,
  FolderBrowserListingMode,
  FolderBrowserPage,
  FolderBrowserSource,
} from './model/types';
import {
  useFolderBrowser,
  type UseFolderBrowserOptions,
} from './use-folder-browser';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

type Item = { format: 'mp3' | 'pdf' };

type Call = {
  kind: 'list' | 'search';
  folderId: string;
  onProgress?: (entries: FolderBrowserEntry<Item>[]) => void;
  query?: string;
  reject: (error: unknown) => void;
  resolve: (page: FolderBrowserPage<Item> & { isIncomplete?: boolean }) => void;
  signal: AbortSignal;
  token?: string;
};

const ROOT: FolderBrowserLocation = {
  id: 'root',
  name: 'Library',
  rootId: 'root',
};
const CHOIR: FolderBrowserLocation = {
  id: 'choir',
  name: 'Choir',
  rootId: 'root',
};
const SPRING: FolderBrowserLocation = {
  id: 'spring',
  name: 'Spring',
  rootId: 'root',
};

const folderEntry = (
  location: FolderBrowserLocation,
): Extract<FolderBrowserEntry<Item>, { kind: 'folder' }> => ({
  id: location.id,
  kind: 'folder',
  name: location.name,
});
const itemEntry = (
  id: string,
  format: Item['format'],
): FolderBrowserEntry<Item> => ({
  id,
  item: { format },
  kind: 'item',
  name: id,
});

// A source the spec answers by hand, standing in for the library or Drive, so
// ordering, paging and cancellation can be driven step by step.
const createControlledSource = () => {
  const calls: Call[] = [];
  const source: FolderBrowserSource<Item> = {
    classifyFailure: (error) =>
      error instanceof Error && error.message === '401'
        ? 'needs-drive-access'
        : 'unavailable',
    list: (folder, { onProgress, signal, token }) =>
      new Promise((resolve, reject) => {
        calls.push({
          folderId: folder.id,
          kind: 'list',
          onProgress,
          reject,
          resolve,
          signal,
          token,
        });
      }),
    pathTo: async (folderId) =>
      folderId === SPRING.id ? [ROOT, CHOIR, SPRING] : [],
    roots: [ROOT],
    search: (query, scope, signal, onProgress) =>
      new Promise((resolve, reject) => {
        calls.push({
          folderId: scope === 'everywhere' ? 'everywhere' : scope.id,
          kind: 'search',
          onProgress,
          query,
          reject,
          resolve: (page) =>
            resolve({
              entries: page.entries,
              isIncomplete: page.isIncomplete ?? false,
            }),
          signal,
        });
      }),
  };

  return { calls, source };
};

const BROWSE: FolderBrowserListingMode<Item> = { kind: 'browse' };

const renderBrowser = async (options: UseFolderBrowserOptions<Item>) => {
  const box: { current: ReturnType<typeof useFolderBrowser<Item>> | null } = {
    current: null,
  };
  const Harness = () => {
    box.current = useFolderBrowser(options);

    return null;
  };

  await act(async () => {
    create(createElement(Harness));
  });

  return box;
};

const rowIds = (box: {
  current: ReturnType<typeof useFolderBrowser<Item>> | null;
}) => {
  const listing = box.current?.listing;

  return listing?.kind === 'entries'
    ? listing.rows.map(({ entry }) => entry.id)
    : listing?.kind;
};

describe('useFolderBrowser', () => {
  it('lists the first root on open', async () => {
    const { calls, source } = createControlledSource();
    const box = await renderBrowser({ mode: BROWSE, source });

    assert.equal(rowIds(box), 'loading');
    await act(async () => calls[0]?.resolve({ entries: [folderEntry(CHOIR)] }));

    assert.deepEqual(rowIds(box), ['choir']);
    assert.equal(box.current?.canGoBack, false);
  });

  it('opens at a remembered path and shows its breadcrumb', async () => {
    const { calls, source } = createControlledSource();
    const box = await renderBrowser({
      initialPath: [ROOT, CHOIR, SPRING],
      mode: BROWSE,
      source,
    });

    assert.equal(calls[0]?.folderId, 'spring');
    assert.deepEqual(
      box.current?.breadcrumbs.map(({ label }) => label),
      ['Library', 'Choir', 'Spring'],
    );
  });

  it('opens a folder, aborts the old listing and ignores its late answer', async () => {
    const { calls, source } = createControlledSource();
    const box = await renderBrowser({ mode: BROWSE, source });

    await act(async () => box.current?.openFolder(folderEntry(CHOIR)));
    assert.equal(calls[0]?.signal.aborted, true);
    await act(async () => calls[0]?.resolve({ entries: [folderEntry(CHOIR)] }));
    assert.equal(rowIds(box), 'loading');

    await act(async () =>
      calls[1]?.resolve({ entries: [folderEntry(SPRING)] }),
    );
    assert.deepEqual(rowIds(box), ['spring']);
    assert.equal(box.current?.canGoBack, true);
  });

  it('shows streamed rows before the folder finishes', async () => {
    const { calls, source } = createControlledSource();
    const box = await renderBrowser({ mode: BROWSE, source });

    await act(async () => calls[0]?.onProgress?.([folderEntry(CHOIR)]));

    assert.deepEqual(rowIds(box), ['choir']);
    assert.equal(
      box.current?.listing.kind === 'entries' && box.current.listing.pageStatus,
      'loading-more',
    );
  });

  it('pages on its own while a folder picker has nothing to show yet', async () => {
    const { calls, source } = createControlledSource();
    const box = await renderBrowser({ mode: { kind: 'pick-folder' }, source });

    await act(async () =>
      calls[0]?.resolve({
        entries: [itemEntry('a.mp3', 'mp3')],
        nextToken: 'p2',
      }),
    );

    assert.equal(calls[1]?.token, 'p2');
    await act(async () => calls[1]?.resolve({ entries: [folderEntry(CHOIR)] }));
    assert.deepEqual(rowIds(box), ['choir']);
  });

  it('fails with the source’s reason and lists again on retry', async () => {
    const { calls, source } = createControlledSource();
    const box = await renderBrowser({ mode: BROWSE, source });

    await act(async () => calls[0]?.reject(new Error('401')));
    assert.deepEqual(box.current?.listing, {
      kind: 'failed',
      reason: 'needs-drive-access',
    });

    await act(async () => box.current?.retry());
    assert.equal(calls.length, 2);
    assert.equal(rowIds(box), 'loading');
  });

  describe('search', () => {
    it('searches the folder shown, then everywhere when widened', async () => {
      const { calls, source } = createControlledSource();
      const box = await renderBrowser({
        initialPath: [ROOT, CHOIR],
        mode: BROWSE,
        source,
      });

      await act(async () => box.current?.setQuery('alt'));
      assert.deepEqual(
        calls
          .slice(1)
          .map(({ folderId, kind, query }) => [kind, folderId, query]),
        [['search', 'choir', 'alt']],
      );

      await act(async () => box.current?.setScope('everywhere'));
      assert.equal(calls[1]?.signal.aborted, true);
      await act(async () =>
        calls[2]?.resolve({
          entries: [folderEntry(SPRING)],
          isIncomplete: true,
        }),
      );

      assert.deepEqual(rowIds(box), ['spring']);
      assert.equal(box.current?.isSearchIncomplete, true);
    });

    it('opens a folder found by search at its own path and clears the search', async () => {
      const { calls, source } = createControlledSource();
      const box = await renderBrowser({ mode: BROWSE, source });

      await act(async () => box.current?.setQuery('spr'));
      await act(async () => box.current?.openFolder(folderEntry(SPRING)));

      assert.equal(box.current?.query, '');
      assert.equal(box.current?.isSearching, false);
      assert.deepEqual(
        box.current?.navigation.stack.map(({ id }) => id),
        ['root', 'choir', 'spring'],
      );
      assert.equal(calls.at(-1)?.kind, 'list');
      assert.equal(calls.at(-1)?.folderId, 'spring');
    });
  });

  it('reports navigation to a controlling caller instead of moving itself', async () => {
    const { source } = createControlledSource();
    const reported: string[][] = [];
    const box = await renderBrowser({
      mode: BROWSE,
      navigation: { stack: [ROOT] },
      onNavigationChange: (next) =>
        reported.push(next.stack.map(({ id }) => id)),
      source,
    });

    await act(async () => box.current?.openFolder(folderEntry(CHOIR)));

    assert.deepEqual(reported, [['root', 'choir']]);
    assert.equal(box.current?.location.id, 'root');
  });
});
