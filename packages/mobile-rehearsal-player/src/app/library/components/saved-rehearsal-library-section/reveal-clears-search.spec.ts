import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { shouldClearSearchForTrackReveal } from './reveal-clears-search';

describe('shouldClearSearchForTrackReveal', () => {
  it('clears an active search query', () => {
    assert.equal(
      shouldClearSearchForTrackReveal({
        activeSearchQuery: 'alto',
        searchInputValue: 'alto',
        selectedTagFilterCount: 0,
      }),
      true,
    );
  });

  it('clears typed text that has not been applied yet', () => {
    assert.equal(
      shouldClearSearchForTrackReveal({
        activeSearchQuery: null,
        searchInputValue: 'alt',
        selectedTagFilterCount: 0,
      }),
      true,
    );
  });

  it('clears selected tag filters', () => {
    assert.equal(
      shouldClearSearchForTrackReveal({
        activeSearchQuery: null,
        searchInputValue: '',
        selectedTagFilterCount: 1,
      }),
      true,
    );
  });

  it('leaves an unfiltered list alone', () => {
    assert.equal(
      shouldClearSearchForTrackReveal({
        activeSearchQuery: null,
        searchInputValue: '  ',
        selectedTagFilterCount: 0,
      }),
      false,
    );
  });
});
