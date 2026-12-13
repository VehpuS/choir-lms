import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { indexRehearsalLibraryFolders } from '@org/audio-library-models';

import type {
  LibraryFilesFolderRow,
  LibraryFilesTrackRow,
} from '../../saved-rehearsal-library/library-files-model';
import {
  buildLibraryFilesDestinationRule,
  describeLibraryFilesDestinationEyebrow,
  getLibraryFilesRowOriginFolderId,
  toLibraryFilesPickerResult,
  type PendingLibraryFilesDestinationAction,
} from './library-files-destination-picker-model';

const folder = (id: string, name: string, parentFolderId: string | null) => ({
  createdAt: '2026-05-10T10:00:00.000Z',
  id,
  name,
  parentFolderId,
});

const FOLDERS_BY_ID = indexRehearsalLibraryFolders([
  folder('root', 'Library', null),
  folder('current', 'Current', 'root'),
  folder('current-child', 'Current child', 'current'),
  folder('destination', 'Destination', 'root'),
]);

const at = (id: string) => ({ id, name: id, rootId: 'root' });

// Only the fields the picker reads; the rest of a row does not affect it.
const TRACK_ROW = {
  fileLink: {
    entityId: 'source-1',
    entityKind: 'track',
    id: 'file-link:track:source-1',
    parentFolderId: 'current',
  },
  kind: 'track',
  label: 'Full Choir.mp3',
} as LibraryFilesTrackRow;

const FOLDER_ROW = {
  folder: folder('current', 'Current', 'root'),
  kind: 'folder',
  label: 'Current',
} as LibraryFilesFolderRow;

const move = (
  row: PendingLibraryFilesDestinationAction['row'],
): PendingLibraryFilesDestinationAction => ({ kind: 'move', row });
const copy = (
  row: PendingLibraryFilesDestinationAction['row'],
): PendingLibraryFilesDestinationAction => ({ kind: 'copy', row });

const CLASH =
  'An item named "Full Choir.mp3" already exists in the target folder.';

describe('library files destination picker model', () => {
  it('opens a row’s picker in the folder the row sits in', () => {
    assert.equal(getLibraryFilesRowOriginFolderId(TRACK_ROW), 'current');
    assert.equal(getLibraryFilesRowOriginFolderId(FOLDER_ROW), 'root');
    assert.equal(
      describeLibraryFilesDestinationEyebrow(move(TRACK_ROW)),
      'Move “Full Choir.mp3”',
    );
  });

  it('blocks moving a folder into itself or below it, and back where it is', () => {
    const rule = buildLibraryFilesDestinationRule(
      move(FOLDER_ROW),
      FOLDERS_BY_ID,
    );

    assert.equal(rule(at('current')) !== true, true);
    assert.equal(rule(at('current-child')) !== true, true);
    assert.equal(rule(at('root')) !== true, true, 'already there');
    assert.equal(rule(at('destination')), true);
  });

  it('lets a copy go anywhere, its own folder included', () => {
    const rule = buildLibraryFilesDestinationRule(
      copy(TRACK_ROW),
      FOLDERS_BY_ID,
    );

    assert.equal(rule(at('current')), true);
  });

  it('reports a finished move as done', () => {
    assert.deepEqual(
      toLibraryFilesPickerResult({
        action: move(TRACK_ROW),
        onRenameBeforeRetry: () => undefined,
        result: { didComplete: true, issue: null },
        retryCopy: async () => ({ status: 'done' }),
      }),
      { status: 'done' },
    );
  });

  it('offers to rename first when a move clashes, and hands the name over', async () => {
    const renamed: string[] = [];
    const result = toLibraryFilesPickerResult({
      action: move(TRACK_ROW),
      onRenameBeforeRetry: (name) => renamed.push(name),
      result: {
        didComplete: false,
        issue: {
          message: CLASH,
          recovery: {
            kind: 'rename-before-retry',
            label: 'Rename first',
            suggestedName: 'Full Choir (2).mp3',
          },
          title: 'Could not move',
        },
      },
      retryCopy: async () => ({ status: 'done' }),
    });

    assert.equal(
      result.status === 'issue' && result.recovery?.label,
      'Rename first',
    );
    await (result.status === 'issue' ? result.recovery?.run() : undefined);
    assert.deepEqual(renamed, ['Full Choir (2).mp3']);
  });

  it('retries a clashing copy under the suggested name', async () => {
    const retried: string[] = [];
    const result = toLibraryFilesPickerResult({
      action: copy(TRACK_ROW),
      onRenameBeforeRetry: () => undefined,
      result: {
        didComplete: false,
        issue: {
          message: CLASH,
          recovery: {
            kind: 'retry-copy-with-suggested-name',
            label: 'Keep both',
            suggestedName: 'Full Choir (2).mp3',
          },
          title: 'Could not copy',
        },
      },
      retryCopy: async (name) => {
        retried.push(name);
        return { status: 'done' };
      },
    });

    assert.deepEqual(
      await (result.status === 'issue' ? result.recovery?.run() : undefined),
      { status: 'done' },
    );
    assert.deepEqual(retried, ['Full Choir (2).mp3']);
  });

  it('shows other failures without a recovery', () => {
    assert.deepEqual(
      toLibraryFilesPickerResult({
        action: move(FOLDER_ROW),
        onRenameBeforeRetry: () => undefined,
        result: {
          didComplete: false,
          issue: { message: 'Storage is full.', title: 'Could not move' },
        },
        retryCopy: async () => ({ status: 'done' }),
      }),
      {
        issue: { message: 'Storage is full.', title: 'Could not move' },
        status: 'issue',
      },
    );
  });
});
