import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  COMPACT_HEADER_MAX_WINDOW_HEIGHT,
  resolveFolderBrowserHeaderLayout,
} from './header-layout';

const TALL = COMPACT_HEADER_MAX_WINDOW_HEIGHT;
const SHORT = COMPACT_HEADER_MAX_WINDOW_HEIGHT - 1;

describe('resolveFolderBrowserHeaderLayout', () => {
  it('shows search and chips on a tall window, with no toggle', () => {
    assert.deepEqual(
      resolveFolderBrowserHeaderLayout({
        canSearch: true,
        isExpanded: false,
        isSearching: false,
        windowHeight: TALL,
      }),
      { showExtras: true, showSearch: true, showToggle: false },
    );
  });

  it('folds search and chips behind the toggle on a short window', () => {
    assert.deepEqual(
      resolveFolderBrowserHeaderLayout({
        canSearch: true,
        isExpanded: false,
        isSearching: false,
        windowHeight: SHORT,
      }),
      { showExtras: false, showSearch: false, showToggle: true },
    );
  });

  it('unfolds them when toggled or while a search runs', () => {
    for (const state of [
      { isExpanded: true, isSearching: false },
      { isExpanded: false, isSearching: true },
    ]) {
      assert.deepEqual(
        resolveFolderBrowserHeaderLayout({
          ...state,
          canSearch: true,
          windowHeight: SHORT,
        }),
        { showExtras: true, showSearch: true, showToggle: true },
      );
    }
  });

  it('never shows a search field for a source that cannot search', () => {
    assert.equal(
      resolveFolderBrowserHeaderLayout({
        canSearch: false,
        isExpanded: true,
        isSearching: false,
        windowHeight: TALL,
      }).showSearch,
      false,
    );
  });
});
