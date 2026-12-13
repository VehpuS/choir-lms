/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  RehearsalLibraryFileLinkNode,
  RehearsalLibraryFileTree,
  RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

import type {
  ClassifiedDriveImportFolderIntent,
  ClassifiedDriveImportTrackIntent,
} from './drive-import-plan-classification.js';
import type { DriveImportFolderTarget } from './drive-import-planner.js';
import type { DriveImportOutcome } from './drive-import-status.js';
import {
  getDriveImportTopLevelIds,
  mergeDriveImportTopLevelIds,
  selectDriveImportTopLevelItems,
} from './drive-import-top-level-items.js';

const DESTINATION = 'destination';
const AT_DESTINATION: DriveImportFolderTarget = {
  folderId: DESTINATION,
  kind: 'library-folder',
};
const IN_PLANNED_FOLDER: DriveImportFolderTarget = {
  driveFolderId: 'drive-warmups',
  kind: 'planned-folder',
};

// Only the fields the top-level lookup reads; the planner fills the rest.
const folderIntent = (
  libraryFolderId: string,
  parent: DriveImportFolderTarget,
) => ({ libraryFolderId, parent }) as ClassifiedDriveImportFolderIntent;
const trackIntent = (id: string, targetFolder: DriveImportFolderTarget) =>
  ({
    canonicalSourceId: `source-${id}`,
    libraryFileLinkId: `link-${id}`,
    targetFolder,
  }) as ClassifiedDriveImportTrackIntent;

const folder = (
  id: string,
  parentFolderId: string,
): RehearsalLibraryFolderNode => ({
  createdAt: '2026-12-08T00:00:00.000Z',
  id,
  name: id,
  parentFolderId,
});
const link = (
  id: string,
  parentFolderId: string,
): RehearsalLibraryFileLinkNode => ({
  entityId: `source-${id}`,
  entityKind: 'track',
  id: `link-${id}`,
  parentFolderId,
});
const outcome = (
  itemKind: DriveImportOutcome['itemKind'],
  itemId: string,
  status: Exclude<DriveImportOutcome['status'], 'failed'>,
): DriveImportOutcome => ({ itemId, itemKind, itemName: itemId, status });

const PLAN = {
  destinationFolderId: DESTINATION,
  folders: [
    folderIntent('warmups', AT_DESTINATION),
    folderIntent('existing', AT_DESTINATION),
    folderIntent('nested', IN_PLANNED_FOLDER),
  ],
  tracks: [
    trackIntent('alto', AT_DESTINATION),
    trackIntent('bass', AT_DESTINATION),
    trackIntent('tenor', AT_DESTINATION),
    trackIntent('nested-track', IN_PLANNED_FOLDER),
  ],
};
const OUTCOMES = [
  outcome('folder', 'warmups', 'created'),
  outcome('folder', 'existing', 'reused'),
  outcome('folder', 'nested', 'created'),
  outcome('source', 'source-alto', 'created'),
  outcome('source', 'source-bass', 'reused'),
  outcome('source', 'source-tenor', 'already-present'),
  outcome('source', 'source-nested-track', 'created'),
];
const buildTree = (
  folders: RehearsalLibraryFolderNode[],
  fileLinks: RehearsalLibraryFileLinkNode[],
): RehearsalLibraryFileTree => ({
  fileLinks,
  folders: [folder(DESTINATION, 'root'), ...folders],
  rootFolderId: 'root',
  version: 1,
});
const TREE = buildTree(
  [
    folder('warmups', DESTINATION),
    folder('existing', DESTINATION),
    folder('nested', 'warmups'),
  ],
  [
    link('alto', DESTINATION),
    link('bass', DESTINATION),
    link('tenor', DESTINATION),
    link('nested-track', 'nested'),
  ],
);

const nodeIds = (items: ReturnType<typeof selectDriveImportTopLevelItems>) =>
  items.map((item) =>
    item.kind === 'folder' ? item.folder.id : item.fileLink.id,
  );
const idsOf = (tree: RehearsalLibraryFileTree) =>
  nodeIds(
    selectDriveImportTopLevelItems(
      getDriveImportTopLevelIds({ outcomes: OUTCOMES, plan: PLAN }),
      tree,
    ),
  );

describe('getDriveImportTopLevelItems', () => {
  it('lists the folders created and the tracks linked at the destination', () => {
    assert.deepEqual(idsOf(TREE), ['warmups', 'link-alto', 'link-bass']);
  });

  it('leaves out items that are no longer at the destination', () => {
    const moved = buildTree(
      [folder('warmups', 'elsewhere'), folder('elsewhere', DESTINATION)],
      [link('alto', 'elsewhere'), link('bass', DESTINATION)],
    );

    assert.deepEqual(idsOf(moved), ['link-bass']);
  });

  it('lists nothing before the tree has loaded', () => {
    assert.deepEqual(
      selectDriveImportTopLevelItems(
        getDriveImportTopLevelIds({ outcomes: OUTCOMES, plan: PLAN }),
        null,
      ),
      [],
    );
  });

  it('keeps what an earlier run created when a retry adds more', () => {
    const firstRun = getDriveImportTopLevelIds({
      outcomes: [outcome('source', 'source-alto', 'created')],
      plan: PLAN,
    });
    const retry = getDriveImportTopLevelIds({
      outcomes: [outcome('source', 'source-bass', 'reused')],
      plan: PLAN,
    });

    assert.deepEqual(
      nodeIds(
        selectDriveImportTopLevelItems(
          mergeDriveImportTopLevelIds(firstRun, retry),
          TREE,
        ),
      ),
      ['link-alto', 'link-bass'],
    );
  });

  it('starts over for a run into another destination', () => {
    const firstRun = getDriveImportTopLevelIds({
      outcomes: OUTCOMES,
      plan: PLAN,
    });
    const elsewhere = getDriveImportTopLevelIds({
      outcomes: [],
      plan: { ...PLAN, destinationFolderId: 'elsewhere' },
    });

    assert.equal(mergeDriveImportTopLevelIds(firstRun, elsewhere), elsewhere);
  });
});
