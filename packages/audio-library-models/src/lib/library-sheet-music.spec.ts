import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  changeLibrarySheetMusic,
  copySheetMusicToLibrary,
  createLibrarySheetMusic,
  findLibrarySheetMusicByLocation,
  parseLibrarySheetMusicList,
  type LibrarySheetMusic,
} from './library-sheet-music.ts';
import type { SheetMusicSource } from './source-sheet-music.ts';

const ADDED_AT = '2026-01-01T00:00:00.000Z';
const SAVED_AT = '2027-01-01T00:00:00.000Z';

const trackSource: SheetMusicSource = {
  id: 'sheet-music:track',
  label: 'Kyrie',
  location: { kind: 'drive', fileId: 'drive-1', name: 'Kyrie.musicxml' },
  format: 'musicxml',
  partSelection: { include: ['Alto'] },
  addedAt: ADDED_AT,
};

const buildSaved = (
  id: string,
  source: Partial<SheetMusicSource> = {},
): LibrarySheetMusic => ({
  id,
  source: { ...trackSource, ...source, id },
  createdAt: SAVED_AT,
});

describe('library sheet music', () => {
  it('creates a saved score whose source carries the same id', () => {
    const saved = createLibrarySheetMusic(
      {
        format: 'pdf',
        label: '  Gloria  ',
        location: { kind: 'url', url: 'https://host.example/gloria.pdf' },
      },
      { id: 'sm-1', createdAt: SAVED_AT },
    );

    assert.deepEqual(saved, {
      id: 'sm-1',
      source: {
        id: 'sm-1',
        label: 'Gloria',
        location: { kind: 'url', url: 'https://host.example/gloria.pdf' },
        format: 'pdf',
        addedAt: SAVED_AT,
      },
      createdAt: SAVED_AT,
    });
  });

  it('refuses a link that cannot be used', () => {
    assert.equal(
      createLibrarySheetMusic({
        format: 'pdf',
        label: 'Gloria',
        location: { kind: 'url', url: 'not a link' },
      }),
      undefined,
    );
  });

  it('copies a track source with its settings under a new id', () => {
    const copy = copySheetMusicToLibrary(
      { ...trackSource, pdfLayout: 'pages' },
      { id: 'sm-2', createdAt: SAVED_AT },
    );

    assert.equal(copy.id, 'sm-2');
    assert.deepEqual(copy.source, {
      ...trackSource,
      id: 'sm-2',
      pdfLayout: 'pages',
      addedAt: SAVED_AT,
    });
  });

  it('keeps good records and drops bad or repeated ones', () => {
    const good = buildSaved('sm-1');

    assert.deepEqual(
      parseLibrarySheetMusicList([
        good,
        null,
        { id: 'sm-2', createdAt: SAVED_AT },
        { ...good, source: { ...good.source, location: null } },
        good,
      ]),
      [good],
    );
  });

  it('gives a record one id and a created time when they are missing or differ', () => {
    const [parsed] = parseLibrarySheetMusicList([
      { id: 'sm-1', source: trackSource },
    ]);

    assert.equal(parsed?.source.id, 'sm-1');
    assert.equal(parsed?.createdAt, ADDED_AT);
  });

  it('changes the label and parts, and keeps the old label over a blank one', () => {
    const saved = buildSaved('sm-1');

    assert.equal(
      changeLibrarySheetMusic(saved, { label: 'Kyrie eleison' }).source.label,
      'Kyrie eleison',
    );
    assert.equal(
      changeLibrarySheetMusic(saved, { label: '   ' }).source.label,
      'Kyrie',
    );
    assert.equal(
      changeLibrarySheetMusic(saved, { partSelection: null }).source
        .partSelection,
      undefined,
    );
  });

  it('finds a saved score by its file, whatever it is called', () => {
    const saved = [
      buildSaved('sm-1', { label: 'Renamed' }),
      buildSaved('sm-2', {
        location: { kind: 'url', url: 'https://host.example/a.pdf' },
      }),
    ];

    assert.equal(
      findLibrarySheetMusicByLocation(saved, trackSource.location)?.id,
      'sm-1',
    );
    assert.equal(
      findLibrarySheetMusicByLocation(saved, {
        kind: 'url',
        url: 'https://host.example/a.pdf',
      })?.id,
      'sm-2',
    );
    assert.equal(
      findLibrarySheetMusicByLocation(saved, {
        kind: 'url',
        url: 'https://host.example/b.pdf',
      }),
      undefined,
    );
  });
});
