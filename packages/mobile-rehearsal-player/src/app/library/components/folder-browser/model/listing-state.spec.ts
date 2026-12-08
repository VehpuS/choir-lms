import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createFolderBrowserListingRequests,
  folderBrowserListingReducer as reduce,
  getFolderBrowserEmptyMessage,
  getFolderBrowserFailureCopy,
  getFolderBrowserListingView,
  selectFolderBrowserListedEntries,
  shouldAutoLoadMoreFolderBrowserListing,
  type FolderBrowserListingState,
} from './listing-state';
import type { FolderBrowserEntry, FolderBrowserListingMode } from './types';

type Item = { format: 'mp3' | 'pdf' };

const folderEntry = (id: string): FolderBrowserEntry<Item> => ({
  id,
  kind: 'folder',
  name: id,
});
const itemEntry = (
  id: string,
  format: Item['format'] = 'mp3',
): FolderBrowserEntry<Item> => ({
  id,
  item: { format },
  kind: 'item',
  name: id,
});

const BROWSE: FolderBrowserListingMode<Item> = { kind: 'browse' };
const PICK_FOLDER: FolderBrowserListingMode<Item> = { kind: 'pick-folder' };
const PICK_PDF: FolderBrowserListingMode<Item> = {
  isListed: (item) => item.format === 'pdf',
  kind: 'pick-item',
};

const ready = (
  entries: FolderBrowserEntry<Item>[],
  nextToken?: string,
  requestId = 1,
): FolderBrowserListingState<Item> =>
  reduce<Item>(
    { requestId, status: 'loading' },
    { entries, nextToken, requestId, type: 'page-loaded' },
  );

const ids = (state: FolderBrowserListingState<Item>) =>
  state.status === 'ready' ? state.entries.map(({ id }) => id) : null;

describe('folderBrowserListingReducer', () => {
  it('shows a folder once its first page arrives', () => {
    const state = ready([folderEntry('altos')], 'page-2');

    assert.equal(state.status, 'ready');
    assert.deepEqual(ids(state), ['altos']);
    assert.equal(state.status === 'ready' && state.nextToken, 'page-2');
  });

  it('drops a slow answer for a folder the user has left', () => {
    const leftFolder = reduce<Item>(ready([]), {
      requestId: 2,
      type: 'load-started',
    });
    const late = reduce(leftFolder, {
      entries: [folderEntry('old')],
      requestId: 1,
      type: 'page-loaded',
    });

    assert.equal(late, leftFolder);
  });

  it('appends the next page to the rows already shown', () => {
    const paging = reduce(ready([folderEntry('a')], 'page-2'), {
      requestId: 2,
      type: 'load-more-started',
    });
    const next = reduce(paging, {
      entries: [folderEntry('b')],
      requestId: 2,
      type: 'page-loaded',
    });

    assert.deepEqual(ids(next), ['a', 'b']);
    assert.equal(next.status === 'ready' && next.nextToken, undefined);
  });

  it('ignores a request for more when every page is in', () => {
    const complete = ready([folderEntry('a')]);

    assert.equal(
      reduce(complete, { requestId: 2, type: 'load-more-started' }),
      complete,
    );
  });

  it('keeps the rows when a later page fails', () => {
    const paging = reduce(ready([folderEntry('a')], 'page-2'), {
      requestId: 2,
      type: 'load-more-started',
    });
    const failed = reduce(paging, {
      reason: 'unavailable',
      requestId: 2,
      type: 'load-failed',
    });

    assert.deepEqual(ids(failed), ['a']);
    assert.equal(
      failed.status === 'ready' && failed.pageFailure,
      'unavailable',
    );
  });

  it('fails the whole listing when the first page fails', () => {
    const failed = reduce<Item>(
      { requestId: 1, status: 'loading' },
      { reason: 'needs-drive-access', requestId: 1, type: 'load-failed' },
    );

    assert.deepEqual(failed, {
      reason: 'needs-drive-access',
      requestId: 1,
      status: 'failed',
    });
  });
});

describe('selectFolderBrowserListedEntries', () => {
  const entries = [
    folderEntry('f'),
    itemEntry('song'),
    itemEntry('score', 'pdf'),
  ];
  const listed = (mode: FolderBrowserListingMode<Item>) =>
    selectFolderBrowserListedEntries(entries, mode).map(
      ({ entry, isDisabled }) => [entry.id, isDisabled],
    );

  it('lists everything in browse mode', () => {
    assert.deepEqual(listed(BROWSE), [
      ['f', false],
      ['song', false],
      ['score', false],
    ]);
  });

  it('lists only folders in a folder picker, or items dimmed when asked', () => {
    assert.deepEqual(listed(PICK_FOLDER), [['f', false]]);
    assert.deepEqual(listed({ kind: 'pick-folder', showItems: 'dimmed' }), [
      ['f', false],
      ['song', true],
      ['score', true],
    ]);
  });

  it('lists folders and only the usable items in an item picker', () => {
    assert.deepEqual(listed(PICK_PDF), [
      ['f', false],
      ['score', false],
    ]);
  });
});

describe('getFolderBrowserListingView', () => {
  it('reports loading and failure', () => {
    assert.deepEqual(
      getFolderBrowserListingView<Item>(
        { requestId: 1, status: 'loading' },
        BROWSE,
      ),
      { kind: 'loading' },
    );
    assert.deepEqual(
      getFolderBrowserListingView<Item>(
        { reason: 'unavailable', requestId: 1, status: 'failed' },
        BROWSE,
      ),
      { kind: 'failed', reason: 'unavailable' },
    );
  });

  it('is empty when every page is in and nothing is listed in the mode', () => {
    const onlyFiles = ready([itemEntry('song')]);

    assert.equal(
      getFolderBrowserListingView(onlyFiles, PICK_FOLDER).kind,
      'empty',
    );
    assert.equal(
      getFolderBrowserListingView(onlyFiles, BROWSE).kind,
      'entries',
    );
  });

  it('is not empty while pages remain, and asks for the next one', () => {
    const pageOfFiles = ready([itemEntry('song')], 'page-2');
    const view = getFolderBrowserListingView(pageOfFiles, PICK_FOLDER);

    assert.equal(view.kind === 'entries' && view.pageStatus, 'has-more');
    assert.equal(
      shouldAutoLoadMoreFolderBrowserListing(pageOfFiles, PICK_FOLDER),
      true,
    );
    assert.equal(
      shouldAutoLoadMoreFolderBrowserListing(pageOfFiles, BROWSE),
      false,
    );
  });

  it('marks the page status under the last row', () => {
    const base = ready([folderEntry('a')], 'page-2');
    const paging = reduce(base, { requestId: 2, type: 'load-more-started' });
    const failed = reduce(paging, {
      reason: 'unavailable',
      requestId: 2,
      type: 'load-failed',
    });
    const status = (state: FolderBrowserListingState<Item>) => {
      const view = getFolderBrowserListingView(state, BROWSE);

      return view.kind === 'entries' ? view.pageStatus : view.kind;
    };

    assert.equal(status(ready([folderEntry('a')])), 'complete');
    assert.equal(status(base), 'has-more');
    assert.equal(status(paging), 'loading-more');
    assert.equal(status(failed), 'page-failed');
  });
});

describe('createFolderBrowserListingRequests', () => {
  it('aborts the previous request when a new one starts', () => {
    const requests = createFolderBrowserListingRequests();
    const first = requests.begin();
    const second = requests.begin();

    assert.equal(first.signal.aborted, true);
    assert.equal(second.signal.aborted, false);
    assert.equal(requests.isLatest(first.requestId), false);
    assert.equal(requests.isLatest(second.requestId), true);
  });

  it('aborts the latest request on cancel', () => {
    const requests = createFolderBrowserListingRequests();
    const request = requests.begin();

    requests.cancel();

    assert.equal(request.signal.aborted, true);
  });
});

describe('listing copy', () => {
  it('offers Reconnect Drive for missing access and Try again otherwise', () => {
    assert.equal(
      getFolderBrowserFailureCopy('needs-drive-access').actionLabel,
      'Reconnect Drive',
    );
    assert.equal(getFolderBrowserFailureCopy('unavailable').action, 'retry');
  });

  it('says No folders here in a folder picker, with what can still be done', () => {
    assert.equal(
      getFolderBrowserEmptyMessage('pick-folder'),
      'No folders here.',
    );
    assert.equal(
      getFolderBrowserEmptyMessage('pick-folder', {
        canCreateFolder: true,
        verb: 'Move',
      }),
      'No folders here. Move here, or make a new folder.',
    );
  });
});
