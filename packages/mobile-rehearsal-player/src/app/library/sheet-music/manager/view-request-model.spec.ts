import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { SheetMusicSource } from '@org/audio-library-models';

import { resolveSheetMusicViewTarget } from './view-request-model';

const sheet = (
  id: string,
  format: SheetMusicSource['format'],
  url = `https://scores.test/${id}`,
): SheetMusicSource => ({
  addedAt: '2026-01-01T00:00:00.000Z',
  format,
  id,
  label: id,
  location: { kind: 'url', url },
});

const tenor = {
  id: 'tenor',
  sheetMusic: [sheet('pdf', 'pdf'), sheet('muse', 'musescore')],
};
// An adjusted track shows its parent's list.
const tenorSlower = { id: 'tenor-slower', adjustment: { sourceRef: 'tenor' } };
const sources = [tenor, tenorSlower];

describe('resolveSheetMusicViewTarget', () => {
  it('opens a file the viewer can show in the viewer', () => {
    assert.deepEqual(
      resolveSheetMusicViewTarget(
        { trackId: 'tenor', sheetMusicId: 'pdf' },
        sources,
      ),
      { kind: 'viewer', item: tenor, sheetMusicId: 'pdf' },
    );
  });

  it('reads an adjusted track from its parent track', () => {
    assert.deepEqual(
      resolveSheetMusicViewTarget(
        { trackId: 'tenor-slower', sheetMusicId: 'pdf' },
        sources,
      ),
      { kind: 'viewer', item: tenorSlower, sheetMusicId: 'pdf' },
    );
  });

  it('opens a file the viewer cannot show outside the app', () => {
    assert.deepEqual(
      resolveSheetMusicViewTarget(
        { trackId: 'tenor', sheetMusicId: 'muse' },
        sources,
      ),
      { kind: 'external', url: 'https://scores.test/muse' },
    );
  });

  it('falls back to the track list when the file is gone or not named', () => {
    assert.deepEqual(
      resolveSheetMusicViewTarget(
        { trackId: 'tenor', sheetMusicId: 'removed' },
        sources,
      ),
      { kind: 'manager', item: tenor },
    );
    assert.deepEqual(
      resolveSheetMusicViewTarget({ trackId: 'tenor' }, sources),
      {
        kind: 'manager',
        item: tenor,
      },
    );
  });

  it('opens nothing when the track or its parent is gone', () => {
    assert.equal(
      resolveSheetMusicViewTarget(
        { trackId: 'bass', sheetMusicId: 'pdf' },
        sources,
      ),
      null,
    );
    assert.equal(
      resolveSheetMusicViewTarget(
        { trackId: 'tenor-slower', sheetMusicId: 'pdf' },
        [tenorSlower],
      ),
      null,
    );
  });
});
