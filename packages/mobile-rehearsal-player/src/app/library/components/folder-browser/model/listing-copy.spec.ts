import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getFolderBrowserEmptyMessage,
  getFolderBrowserFailureCopy,
} from './listing-copy';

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
