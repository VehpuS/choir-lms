import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import type {
  LibraryFilesRow,
  LibraryFilesTrackRow,
} from '../../saved-rehearsal-library/library-files-model';
import { showTrackRowSourceInAdd } from './files-row-identity';
import { LOOP, SOURCE } from './files-row-actions-test-helpers';

const TRACK_ROW: LibraryFilesTrackRow = {
  fileLink: {
    entityId: SOURCE.id,
    entityKind: 'track',
    id: `file-link:track:${SOURCE.id}`,
    parentFolderId: 'folder:spring',
  },
  isPlayable: true,
  kind: 'track',
  label: SOURCE.name,
  source: SOURCE,
  supportingLabel: 'Track • 4:05',
};

const recordCalls = () => {
  const calls: Array<{
    fromFolderId: string | null | undefined;
    source: DriveLibrarySource;
  }> = [];

  return {
    calls,
    showSourceInAdd(source: DriveLibrarySource, fromFolderId?: string | null) {
      calls.push({ fromFolderId, source });
    },
  };
};

describe('showTrackRowSourceInAdd', () => {
  it('passes the folder the track row is in', () => {
    const recorder = recordCalls();

    showTrackRowSourceInAdd({
      row: TRACK_ROW,
      showSourceInAdd: recorder.showSourceInAdd,
      sourceId: SOURCE.id,
    });

    assert.equal(recorder.calls.length, 1);
    assert.equal(recorder.calls[0]?.source, SOURCE);
    assert.equal(recorder.calls[0]?.fromFolderId, 'folder:spring');
  });

  it('passes the root folder for a track filed at the top level', () => {
    const recorder = recordCalls();
    const row: LibraryFilesRow = {
      ...TRACK_ROW,
      fileLink: {
        ...TRACK_ROW.fileLink,
        parentFolderId: 'folder:library-root',
      },
    };

    showTrackRowSourceInAdd({
      row,
      showSourceInAdd: recorder.showSourceInAdd,
      sourceId: SOURCE.id,
    });

    assert.equal(recorder.calls[0]?.fromFolderId, 'folder:library-root');
  });

  it('does nothing when the action names another track', () => {
    const recorder = recordCalls();

    showTrackRowSourceInAdd({
      row: TRACK_ROW,
      showSourceInAdd: recorder.showSourceInAdd,
      sourceId: 'source:someone-else',
    });

    assert.equal(recorder.calls.length, 0);
  });

  it('does nothing for a loop row', () => {
    const recorder = recordCalls();
    const row: LibraryFilesRow = {
      fileLink: {
        entityId: LOOP.id,
        entityKind: 'loop',
        id: `file-link:loop:${LOOP.id}`,
        parentFolderId: 'folder:spring',
      },
      kind: 'loop',
      label: LOOP.name,
      loop: LOOP,
      playableItem: null,
      source: SOURCE,
      supportingLabel: 'Loop',
    };

    showTrackRowSourceInAdd({
      row,
      showSourceInAdd: recorder.showSourceInAdd,
      sourceId: SOURCE.id,
    });

    assert.equal(recorder.calls.length, 0);
  });

  it('does nothing for a folder row', () => {
    const recorder = recordCalls();
    const row: LibraryFilesRow = {
      childCount: 0,
      folder: {
        createdAt: '2026-05-10T10:00:00.000Z',
        id: 'folder:spring',
        name: 'Spring',
        parentFolderId: 'folder:library-root',
      },
      kind: 'folder',
      label: 'Spring',
      supportingLabel: '0 items',
    };

    showTrackRowSourceInAdd({
      row,
      showSourceInAdd: recorder.showSourceInAdd,
      sourceId: SOURCE.id,
    });

    assert.equal(recorder.calls.length, 0);
  });
});
