import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  indexRehearsalLibraryFolders,
  type RehearsalLibraryFolderNode,
} from '@org/audio-library-models';
import {
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
} from '@org/google-drive';

import {
  DRIVE_SHARED_ROOT_REASON,
  MOVE_INTO_SELECTION_REASON,
  MOVE_TO_ORIGIN_REASON,
  blockDriveRoot,
  blockMoveIntoSelection,
  blockMoveToOrigin,
  combineDestinationRules,
  resolveFolderPickerCommit,
  resolveFolderPickerRow,
} from './destination-rules';
import type { FolderBrowserLocation } from './navigation';

const ROOT_ID = 'files';

const libraryFolder = (
  id: string,
  parentFolderId: string | null,
): RehearsalLibraryFolderNode => ({
  createdAt: '2026-12-08T00:00:00.000Z',
  id,
  name: id,
  parentFolderId,
});

// files / spring / altos, plus files / archive
const FOLDERS = indexRehearsalLibraryFolders([
  libraryFolder(ROOT_ID, null),
  libraryFolder('spring', ROOT_ID),
  libraryFolder('altos', 'spring'),
  libraryFolder('archive', ROOT_ID),
]);

const at = (id: string): FolderBrowserLocation => ({
  id,
  name: `${id} name`,
  rootId: ROOT_ID,
});

const moveSpring = blockMoveIntoSelection(new Set(['spring']), FOLDERS);

describe('blockMoveIntoSelection', () => {
  it('refuses a selected folder and everything inside it', () => {
    for (const id of ['spring', 'altos']) {
      assert.deepEqual(moveSpring(at(id)), {
        includesContents: true,
        reason: MOVE_INTO_SELECTION_REASON,
      });
    }
  });

  it('allows the parent and siblings of a selected folder', () => {
    assert.equal(moveSpring(at(ROOT_ID)), true);
    assert.equal(moveSpring(at('archive')), true);
  });
});

describe('blockMoveToOrigin', () => {
  it('refuses only the folder the selection is in, keeping its contents open', () => {
    const rule = blockMoveToOrigin('spring');

    assert.deepEqual(rule(at('spring')), {
      includesContents: false,
      reason: MOVE_TO_ORIGIN_REASON,
    });
    assert.equal(rule(at('altos')), true);
  });

  it('allows everything without an origin (a selection from several folders)', () => {
    assert.equal(blockMoveToOrigin(null)(at('spring')), true);
  });
});

describe('blockDriveRoot', () => {
  const rule = blockDriveRoot('shared');

  it('refuses the Shared with me root but not the folders under it', () => {
    const sharedRoot = {
      id: SHARED_FOLDERS_ROOT_LOCATION.id,
      name: 'Shared with me',
      rootId: SHARED_FOLDERS_ROOT_LOCATION.id,
    };

    assert.deepEqual(rule(sharedRoot), {
      includesContents: false,
      reason: DRIVE_SHARED_ROOT_REASON,
    });
    assert.equal(
      rule({ id: 'scores', name: 'Scores', rootId: sharedRoot.id }),
      true,
    );
  });

  it('allows the My Drive root', () => {
    assert.equal(
      rule({
        id: MY_DRIVE_ROOT_LOCATION.id,
        name: 'My Drive',
        rootId: MY_DRIVE_ROOT_LOCATION.id,
      }),
      true,
    );
  });
});

describe('combineDestinationRules', () => {
  it('returns the first refusal in order', () => {
    const rule = combineDestinationRules(
      blockMoveToOrigin('spring'),
      moveSpring,
    );

    assert.deepEqual(rule(at('spring')), {
      includesContents: false,
      reason: MOVE_TO_ORIGIN_REASON,
    });
    assert.equal(rule(at('archive')), true);
  });
});

describe('resolveFolderPickerCommit', () => {
  it('labels the commit with the verb and names the folder for screen readers', () => {
    assert.deepEqual(
      resolveFolderPickerCommit({ location: at('archive'), verb: 'Move' }),
      {
        accessibilityLabel: 'Move here, archive name',
        isDisabled: false,
        label: 'Move here',
        reason: undefined,
      },
    );
  });

  it('marks the folder the item is already in', () => {
    const commit = resolveFolderPickerCommit({
      location: at('spring'),
      originFolderId: 'spring',
      verb: 'Copy',
    });

    assert.equal(commit.label, 'Copy here (current folder)');
    assert.equal(
      commit.accessibilityLabel,
      'Copy here, spring name (current folder)',
    );
    assert.equal(commit.isDisabled, false);
  });

  it('is disabled with the reason when the rule refuses the folder', () => {
    const commit = resolveFolderPickerCommit({
      location: at('altos'),
      rule: moveSpring,
      verb: 'Move',
    });

    assert.equal(commit.isDisabled, true);
    assert.equal(commit.reason, MOVE_INTO_SELECTION_REASON);
  });

  it('is disabled without a reason while the caller is busy', () => {
    const commit = resolveFolderPickerCommit({
      isBusy: true,
      location: at('archive'),
      verb: 'Save',
    });

    assert.equal(commit.isDisabled, true);
    assert.equal(commit.reason, undefined);
  });
});

describe('resolveFolderPickerRow', () => {
  it('dims a folder whose contents are refused too, with the reason', () => {
    assert.deepEqual(
      resolveFolderPickerRow(
        { id: 'spring', name: 'spring' },
        at(ROOT_ID),
        moveSpring,
      ),
      { isDimmed: true, reason: MOVE_INTO_SELECTION_REASON },
    );
  });

  it('keeps a folder pressable when only the folder itself is refused', () => {
    assert.deepEqual(
      resolveFolderPickerRow(
        { id: 'spring', name: 'spring' },
        at(ROOT_ID),
        blockMoveToOrigin('spring'),
      ),
      { isDimmed: false },
    );
  });

  it('keeps every row pressable without a rule', () => {
    assert.deepEqual(
      resolveFolderPickerRow({ id: 'spring', name: 'spring' }, at(ROOT_ID)),
      { isDimmed: false },
    );
  });
});
