import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  describeFolderBrowserResultsLine,
  describeFolderBrowserSearchPlaceholder,
  describeFolderBrowserSearchScopes,
} from './search-copy';

const IN_CHOIR = { everywhereLabel: 'all of Drive', folderName: 'Choir' };
const AT_ROOT = { everywhereLabel: 'all of Drive', folderName: undefined };

describe('folder browser search copy', () => {
  it('names the folder a scoped search runs in, and the source otherwise', () => {
    assert.equal(
      describeFolderBrowserSearchPlaceholder('folder', IN_CHOIR),
      'Search in Choir',
    );
    assert.equal(
      describeFolderBrowserSearchPlaceholder('everywhere', IN_CHOIR),
      'Search all of Drive',
    );
    assert.equal(
      describeFolderBrowserSearchPlaceholder('folder', AT_ROOT),
      'Search all of Drive',
    );
  });

  it('offers both scopes by name', () => {
    assert.deepEqual(describeFolderBrowserSearchScopes(IN_CHOIR), {
      everywhere: 'Search all of Drive',
      folder: 'Search in Choir',
    });
  });

  it('says what was searched above the results', () => {
    assert.equal(
      describeFolderBrowserResultsLine(' alto ', 'folder', IN_CHOIR),
      'Results for “alto” in Choir and its subfolders',
    );
    assert.equal(
      describeFolderBrowserResultsLine('alto', 'everywhere', {
        everywhereLabel: 'the whole library',
        folderName: 'Choir',
      }),
      'Results for “alto” in the whole library',
    );
  });
});
