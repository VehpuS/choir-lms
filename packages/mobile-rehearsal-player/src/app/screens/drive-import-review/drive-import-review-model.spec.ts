import type { DriveDiscoveryResult } from '@org/google-drive';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildDriveImportReviewSummaryRows,
  describeDriveImportReviewSummary,
  getDriveImportSummaryBarCopy,
  hasFolderInSelection,
  resolveDriveImportReviewMode,
} from './drive-import-review-model.js';

const buildFolder = (
  overrides: Partial<Extract<DriveDiscoveryResult, { kind: 'folder' }>> = {},
): DriveDiscoveryResult => ({
  id: 'drive-folder-1',
  kind: 'folder',
  name: 'Sopranos',
  rootKind: 'my-drive',
  shared: false,
  ...overrides,
});

const buildAudio = (
  overrides: Partial<Extract<DriveDiscoveryResult, { kind: 'audio' }>> = {},
): DriveDiscoveryResult => ({
  availability: { status: 'available' },
  createdAt: '2026-09-16T00:00:00.000Z',
  driveFileId: 'drive-audio-1',
  id: 'drive-audio-1',
  kind: 'audio',
  mimeType: 'audio/mpeg',
  name: 'Kyrie Alto.mp3',
  provider: 'google-drive',
  rootKind: 'my-drive',
  ...overrides,
});

describe('hasFolderInSelection', () => {
  it('reports true when the selection contains at least one folder', () => {
    assert.equal(hasFolderInSelection([buildAudio(), buildFolder()]), true);
  });

  it('reports false for a folder-free selection of only audio results', () => {
    assert.equal(
      hasFolderInSelection([buildAudio({ id: 'a' }), buildAudio({ id: 'b' })]),
      false,
    );
  });

  it('reports false for an empty selection', () => {
    assert.equal(hasFolderInSelection([]), false);
  });
});

describe('resolveDriveImportReviewMode', () => {
  it('forces flatten for a folder-free selection regardless of any chosen mode', () => {
    assert.equal(
      resolveDriveImportReviewMode({
        hasFolderSelection: false,
        selectedMode: 'preserve-structure',
      }),
      'flatten',
    );
  });

  it('defaults to preserve structure once a folder is selected and no choice was made yet', () => {
    assert.equal(
      resolveDriveImportReviewMode({
        hasFolderSelection: true,
        selectedMode: null,
      }),
      'preserve-structure',
    );
  });

  it('honors an explicit flatten choice when a folder is selected', () => {
    assert.equal(
      resolveDriveImportReviewMode({
        hasFolderSelection: true,
        selectedMode: 'flatten',
      }),
      'flatten',
    );
  });
});

describe('buildDriveImportReviewSummaryRows', () => {
  it('maps every review summary count to a labeled row', () => {
    assert.deepEqual(
      buildDriveImportReviewSummaryRows({
        alreadyPresentTracks: 1,
        collapsedOverlaps: 2,
        foldersToCreate: 3,
        newTracks: 4,
        reusableTracks: 5,
        tracksToImport: 9,
        unsupportedFiles: 6,
      }),
      [
        { key: 'foldersToCreate', label: 'Folders to create', value: 3 },
        { key: 'newTracks', label: 'New tracks', value: 4 },
        { key: 'reusableTracks', label: 'Reused tracks', value: 5 },
        {
          key: 'alreadyPresentTracks',
          label: 'Already in destination',
          value: 1,
        },
        {
          key: 'unsupportedFiles',
          label: 'Unsupported files skipped',
          value: 6,
        },
        {
          key: 'collapsedOverlaps',
          label: 'Overlapping selections collapsed',
          value: 2,
        },
      ],
    );
  });
});

const EMPTY_SUMMARY = {
  alreadyPresentTracks: 0,
  collapsedOverlaps: 0,
  foldersToCreate: 0,
  newTracks: 0,
  reusableTracks: 0,
  tracksToImport: 0,
  unsupportedFiles: 0,
};

describe('describeDriveImportReviewSummary', () => {
  it('leads with the new tracks and leaves out what is zero', () => {
    assert.equal(
      describeDriveImportReviewSummary({
        ...EMPTY_SUMMARY,
        foldersToCreate: 2,
        newTracks: 8,
        reusableTracks: 1,
      }),
      '8 new tracks, 2 new folders, 1 reused',
    );
    assert.equal(
      describeDriveImportReviewSummary({
        ...EMPTY_SUMMARY,
        foldersToCreate: 1,
        newTracks: 1,
      }),
      '1 new track, 1 new folder',
    );
  });

  it('says so when nothing is new, and why', () => {
    assert.equal(
      describeDriveImportReviewSummary({
        ...EMPTY_SUMMARY,
        alreadyPresentTracks: 3,
        unsupportedFiles: 1,
      }),
      'No new tracks, 3 already here, 1 skipped',
    );
  });
});

describe('getDriveImportSummaryBarCopy', () => {
  it('counts the folders read while the plan is made', () => {
    assert.deepEqual(
      getDriveImportSummaryBarCopy(
        {
          progress: { completedItems: 1, phase: 'preparing', totalItems: 2 },
          status: 'preparing',
        },
        4,
      ),
      {
        detail: '1 of 2 folders',
        isPlanning: true,
        title: 'Calculating import summary',
        tone: 'neutral',
      },
    );
  });

  it('shows the selection instead when there is no folder to read', () => {
    assert.equal(
      getDriveImportSummaryBarCopy(
        {
          progress: { completedItems: 0, phase: 'preparing', totalItems: 0 },
          status: 'preparing',
        },
        1,
      ).detail,
      '1 item selected',
    );
  });

  it('says why a plan failed', () => {
    const copy = getDriveImportSummaryBarCopy(
      {
        message: 'Drive did not answer.',
        operation: 'plan',
        status: 'error',
      },
      2,
    );

    assert.equal(copy.title, 'The import review could not be prepared.');
    assert.equal(copy.detail, 'Drive did not answer.');
    assert.equal(copy.tone, 'danger');
  });
});
