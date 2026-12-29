import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildImportPreviewTiles } from './import-preview-model';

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
