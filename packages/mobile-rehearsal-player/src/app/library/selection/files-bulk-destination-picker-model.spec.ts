import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { PlacementItem } from '@org/audio-library-runtime';
import { indexRehearsalLibraryFolders } from '@org/audio-library-models';

import {
  buildBulkDestinationRule,
  describeBulkDestinationEyebrow,
  getBulkSelectionOriginFolderId,
} from './files-bulk-destination-picker-model';

const folder = (id: string, parentFolderId: string | null) => ({
  createdAt: '2026-01-01T00:00:00.000Z',
  id,
  name: id,
  parentFolderId,
});
const FOLDERS = [
  folder('root', null),
  folder('verses', 'root'),
  folder('alto', 'verses'),
  folder('other', 'root'),
];
const FOLDERS_BY_ID = indexRehearsalLibraryFolders(FOLDERS);

const folderItem = (id: string): PlacementItem => ({
  folder: FOLDERS_BY_ID.get(id) ?? folder(id, 'root'),
  kind: 'folder',
});
const linkItem = (id: string, parentFolderId: string): PlacementItem => ({
  fileLink: {
    entityId: id,
    entityKind: 'track',
    id: `file-link:track:${id}`,
    parentFolderId,
  },
  kind: 'link',
});
const at = (id: string) => ({ id, name: id, rootId: 'root' });

describe('bulk destination picker model', () => {
  it('counts the selection in the eyebrow', () => {
    assert.equal(describeBulkDestinationEyebrow('move', 3), 'Move 3 items');
    assert.equal(describeBulkDestinationEyebrow('copy', 1), 'Copy 1 item');
  });

  it('finds the shared folder of a selection, and none when it spans folders', () => {
    assert.equal(
      getBulkSelectionOriginFolderId([
        folderItem('verses'),
        linkItem('a', 'root'),
      ]),
      'root',
    );
    assert.equal(
      getBulkSelectionOriginFolderId([
        linkItem('a', 'root'),
        linkItem('b', 'verses'),
      ]),
      null,
    );
  });

  it('blocks moving a selected folder into itself, below it, or back where it is', () => {
    const rule = buildBulkDestinationRule({
      foldersById: FOLDERS_BY_ID,
      items: [folderItem('verses'), linkItem('a', 'root')],
      mode: 'move',
    });

    assert.notEqual(rule(at('verses')), true);
    assert.notEqual(rule(at('alto')), true);
    assert.notEqual(rule(at('root')), true, 'already there');
    assert.equal(rule(at('other')), true);
  });

  it('lets a copy go anywhere, the selection’s own folder included', () => {
    const rule = buildBulkDestinationRule({
      foldersById: FOLDERS_BY_ID,
      items: [folderItem('verses'), linkItem('a', 'root')],
      mode: 'copy',
    });

    assert.equal(rule(at('root')), true);
    assert.equal(rule(at('verses')), true);
  });
});
