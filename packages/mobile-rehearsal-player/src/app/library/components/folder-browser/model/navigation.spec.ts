import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildFolderBrowserBreadcrumbs,
  canGoBackInFolderBrowser,
  createFolderBrowserNavigation,
  folderBrowserNavigationReducer as reduce,
  getCurrentFolderBrowserLocation,
  getFolderBrowserNavigationCopy,
  type FolderBrowserLocation,
  type FolderBrowserNavigation,
  formatFolderBrowserPath,
} from './navigation';

const MY_DRIVE = { id: 'my-drive', name: 'My Drive', rootId: 'my-drive' };
const SHARED = { id: 'shared', name: 'Shared with me', rootId: 'shared' };

const inMyDrive = (id: string): FolderBrowserLocation => ({
  id,
  name: `${id} name`,
  rootId: MY_DRIVE.id,
});

// My Drive / choir / spring
const DEEP: FolderBrowserNavigation = {
  stack: [MY_DRIVE, inMyDrive('choir'), inMyDrive('spring')],
};

const stackIds = (navigation: FolderBrowserNavigation) =>
  navigation.stack.map(({ id }) => id);

describe('folderBrowserNavigationReducer', () => {
  it('opens a folder under the shown one, in the same root', () => {
    const next = reduce(createFolderBrowserNavigation(MY_DRIVE), {
      type: 'open',
      folder: { id: 'choir', name: 'choir name' },
    });

    assert.deepEqual(stackIds(next), ['my-drive', 'choir']);
    assert.deepEqual(getCurrentFolderBrowserLocation(next), inMyDrive('choir'));
  });

  it('changes nothing when opening the folder already shown', () => {
    const next = reduce(DEEP, {
      type: 'open',
      folder: { id: 'spring', name: 'spring name' },
    });

    assert.equal(next, DEEP);
  });

  it('goes back to the parent folder', () => {
    assert.deepEqual(stackIds(reduce(DEEP, { type: 'go-back' })), [
      'my-drive',
      'choir',
    ]);
  });

  it('cannot go back from a root', () => {
    const atRoot = createFolderBrowserNavigation(MY_DRIVE);

    assert.equal(canGoBackInFolderBrowser(atRoot), false);
    assert.equal(reduce(atRoot, { type: 'go-back' }), atRoot);
    assert.equal(canGoBackInFolderBrowser(DEEP), true);
  });

  it('jumps to an ancestor by its breadcrumb index', () => {
    assert.deepEqual(stackIds(reduce(DEEP, { type: 'jump-to', index: 0 })), [
      'my-drive',
    ]);
    assert.deepEqual(stackIds(reduce(DEEP, { type: 'jump-to', index: 1 })), [
      'my-drive',
      'choir',
    ]);
  });

  it('ignores a jump to the shown folder or outside the path', () => {
    for (const index of [2, 3, -1, 0.5]) {
      assert.equal(reduce(DEEP, { type: 'jump-to', index }), DEEP);
    }
  });

  it('starts over at another root', () => {
    const next = reduce(DEEP, { type: 'switch-root', root: SHARED });

    assert.deepEqual(next, { stack: [SHARED] });
  });

  it('opens a folder at its full path', () => {
    const path = [SHARED, { id: 'scores', name: 'Scores', rootId: 'shared' }];

    assert.deepEqual(reduce(DEEP, { type: 'open-at', path }), {
      stack: path,
    });
  });

  it('keeps the shown folder when opening an empty path', () => {
    assert.equal(reduce(DEEP, { type: 'open-at', path: [] }), DEEP);
  });
});

describe('buildFolderBrowserBreadcrumbs', () => {
  it('lists the path root first and marks only the shown folder current', () => {
    const items = buildFolderBrowserBreadcrumbs(DEEP, () => undefined);

    assert.deepEqual(
      items.map(({ isCurrent, label }) => [label, isCurrent]),
      [
        ['My Drive', false],
        ['choir name', false],
        ['spring name', true],
      ],
    );
    assert.equal(items[2].onPress, undefined);
  });

  it('jumps to a segment’s index when an ancestor is pressed', () => {
    const jumps: number[] = [];
    const items = buildFolderBrowserBreadcrumbs(DEEP, (index) => {
      jumps.push(index);
    });

    items[0].onPress?.();
    items[1].onPress?.();

    assert.deepEqual(jumps, [0, 1]);
  });

  it('keeps keys unique when a folder repeats in a corrupt path', () => {
    const repeated: FolderBrowserNavigation = {
      stack: [MY_DRIVE, inMyDrive('a'), inMyDrive('a')],
    };
    const keys = buildFolderBrowserBreadcrumbs(repeated, () => undefined).map(
      ({ key }) => key,
    );

    assert.equal(new Set(keys).size, keys.length);
  });
});

describe('getFolderBrowserNavigationCopy', () => {
  it('titles the shown folder under its parent’s name', () => {
    assert.deepEqual(getFolderBrowserNavigationCopy(DEEP, 'Drive'), {
      eyebrow: 'choir name',
      title: 'spring name',
    });
  });

  it('uses the fallback eyebrow at a root', () => {
    assert.deepEqual(
      getFolderBrowserNavigationCopy(
        createFolderBrowserNavigation(SHARED),
        'Drive',
      ),
      { eyebrow: 'Drive', title: 'Shared with me' },
    );
  });
});

describe('formatFolderBrowserPath', () => {
  it('joins a path from its root with slashes', () => {
    assert.equal(
      formatFolderBrowserPath([
        { name: 'Library' },
        { name: 'Choir' },
        { name: 'Spring' },
      ]),
      'Library / Choir / Spring',
    );
  });
});
