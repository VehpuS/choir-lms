import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { toListedState } from './restore-import-list-model';

const IMPORT_ON_WEB = { canUseDevice: true, mode: 'import' as const };
const RESTORE = { canUseDevice: false, mode: 'restore' as const };

describe('the import and restore lists', () => {
  it('list what Drive answered', () => {
    assert.deepEqual(toListedState({ status: 'ok', bundles: [] }, RESTORE), {
      step: 'list',
      mode: 'restore',
      bundles: [],
      driveNote: null,
    });
  });

  it('stay open without Drive where a file on the device can be chosen', () => {
    const signedOut = toListedState({ status: 'no-session' }, IMPORT_ON_WEB);
    const offline = toListedState(
      { status: 'failed', message: 'You appear to be offline.' },
      IMPORT_ON_WEB,
    );

    assert.equal(
      signedOut.step === 'list' && signedOut.driveNote?.title,
      'Google Drive isn’t connected',
    );
    assert.deepEqual(offline.step === 'list' && offline.driveNote, {
      title: 'Couldn’t look in Google Drive',
      message: 'You appear to be offline.',
    });
  });

  it('say what is missing where only Drive will do', () => {
    assert.deepEqual(toListedState({ status: 'no-session' }, RESTORE), {
      step: 'failed',
      message: 'Connect Google Drive first.',
      librarySafe: true,
    });
    assert.equal(
      toListedState({ status: 'failed', message: 'Offline.' }, RESTORE).step,
      'failed',
    );
  });
});
