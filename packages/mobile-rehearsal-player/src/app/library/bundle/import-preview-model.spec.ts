import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildImportPreviewTiles,
  describeUncheckedFiles,
} from './import-preview-model';

describe('import preview lines', () => {
  const linesFor = (entries: number, details: number) =>
    buildImportPreviewTiles(
      {
        summary: {
          newTracks: 2,
          reusedTracks: 0,
          needsAccessTracks: 0,
          loops: 1,
          playlists: 1,
          composites: 0,
          sheetMusic: 0,
          folders: 1,
          alreadyImported: 0,
        },
      },
      { entries, details },
    ).droppedLines;

  it('say nothing when the whole file could be read', () => {
    assert.deepEqual(linesFor(0, 0), []);
  });

  it('count skipped items and left-out details apart', () => {
    assert.deepEqual(linesFor(2, 1), [
      '2 damaged items were skipped.',
      '1 detail couldn’t be read and is left out.',
    ]);
    assert.deepEqual(linesFor(0, 3), [
      '3 details couldn’t be read and are left out.',
    ]);
  });
});

describe('import preview tiles', () => {
  it('count marked scores only when the file holds marks', () => {
    const summary = {
      newTracks: 2,
      reusedTracks: 0,
      needsAccessTracks: 0,
      loops: 1,
      playlists: 1,
      composites: 0,
      sheetMusic: 0,
      folders: 1,
      alreadyImported: 0,
    };
    const markedTile = (markedScores: number) =>
      buildImportPreviewTiles(
        { summary },
        { entries: 0, details: 0 },
        markedScores,
      ).tiles.find(({ label }) => label.startsWith('marked'));

    assert.equal(markedTile(0), undefined);
    assert.deepEqual(markedTile(1), { label: 'marked score', value: 1 });
  });
});

describe('files whose access was not checked', () => {
  it('says to connect Drive when there is no session', () => {
    assert.equal(
      describeUncheckedFiles(1, false),
      '1 Google Drive file hasn’t been checked. Connect Google Drive to check and play it.',
    );
    assert.equal(
      describeUncheckedFiles(2, false),
      '2 Google Drive files haven’t been checked. Connect Google Drive to check and play them.',
    );
  });

  it('offers a later check when Drive could not answer, and is silent otherwise', () => {
    assert.match(describeUncheckedFiles(3, true) ?? '', /check again after/);
    assert.equal(describeUncheckedFiles(0, true), null);
    assert.equal(describeUncheckedFiles(0, false), null);
  });
});
