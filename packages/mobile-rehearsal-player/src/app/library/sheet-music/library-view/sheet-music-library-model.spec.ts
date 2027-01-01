import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  LibrarySheetMusic,
  SheetMusicSource,
} from '@org/audio-library-models';

import {
  buildSheetMusicLibrary,
  resolveSheetMusicNoResultsMessage,
  selectSheetMusicRows,
} from './sheet-music-library-model';

const AT = '2027-01-01T10:00:00.000Z';
const score = (
  id: string,
  fileId: string,
  label: string,
  addedAt = AT,
): SheetMusicSource => ({
  id,
  label,
  location: { kind: 'drive', fileId, name: `${label}.musicxml` },
  format: 'musicxml',
  addedAt,
});
const saved = (source: SheetMusicSource): LibrarySheetMusic => ({
  id: source.id,
  source,
  createdAt: source.addedAt,
});
const placement = {
  fileLinks: [
    {
      id: 'l-1',
      entityId: 'sm-1',
      entityKind: 'sheet-music' as const,
      parentFolderId: 'concert',
    },
  ],
  folders: [
    { id: 'root', name: 'Library', parentFolderId: null, createdAt: AT },
    {
      id: 'concert',
      name: 'Spring concert',
      parentFolderId: 'root',
      createdAt: AT,
    },
  ],
};
const BY_NAME = { direction: 'asc', field: 'name' } as const;

const library = buildSheetMusicLibrary({
  composites: [
    { id: 'c-1', name: 'Kyrie mix', sheetMusic: [score('c', 'f-2', 'Full')] },
  ],
  placement,
  saved: [saved(score('sm-1', 'f-1', 'Kyrie'))],
  tracks: [
    { id: 't-1', name: 'Alto', sheetMusic: [score('a', 'f-1', 'Alto part')] },
    {
      id: 't-2',
      name: 'Bass',
      sheetMusic: [
        score('b', 'f-1', 'Bass part'),
        score('d', 'f-2', 'Bass score'),
        score('e', 'f-3', 'Solo', '2026-12-01T10:00:00.000Z'),
      ],
    },
    { id: 't-3', name: 'Tenor' },
  ],
});

describe('buildSheetMusicLibrary', () => {
  it('shows a saved file once, with its folder and the tracks it is on', () => {
    assert.deepEqual(
      library.saved.map(({ meta, name }) => [name, meta]),
      [['Kyrie', 'MusicXML · Spring concert · On 2 tracks']],
    );
  });

  it('lists the rest once each, composites included', () => {
    assert.deepEqual(
      library.trackOnly.map(({ meta, name }) => [name, meta]),
      [
        ['Bass score', 'MusicXML · On 1 track, 1 composite'],
        ['Solo', 'MusicXML · Bass'],
      ],
    );
  });

  it('takes the first owner listed for a file with several', () => {
    const [shared] = library.trackOnly;

    assert.equal(shared?.source.id, 'd');
    assert.deepEqual(
      shared?.owners.map(({ id, kind }) => [kind, id]),
      [
        ['track', 't-2'],
        ['composite', 'c-1'],
      ],
    );
  });

  it('marks a page the viewer cannot draw', () => {
    const rows = buildSheetMusicLibrary({
      composites: [],
      placement,
      saved: [
        saved({
          ...score('sm-9', 'x', 'Online'),
          format: 'musescore',
          location: { kind: 'url', url: 'https://musescore.com/user/1' },
        }),
      ],
      tracks: [],
    });

    assert.equal(rows.saved[0]?.isExternal, true);
    assert.equal(library.saved[0]?.isExternal, false);
  });
});

describe('selectSheetMusicRows', () => {
  const names = (query: string | null, sort = BY_NAME as never) => {
    const rows = selectSheetMusicRows(library, { query, sort });

    return [...rows.saved, ...rows.trackOnly].map(({ name }) => name);
  };

  it('searches names, folders and the tracks a file is on', () => {
    assert.deepEqual(names('spring'), ['Kyrie']);
    assert.deepEqual(names('alto'), ['Kyrie']);
    assert.deepEqual(names('bass'), ['Kyrie', 'Bass score', 'Solo']);
    assert.deepEqual(names(null), ['Kyrie', 'Bass score', 'Solo']);
  });

  it('sorts each section by name or by the date added', () => {
    assert.deepEqual(
      names(null, { direction: 'desc', field: 'name' } as never),
      ['Kyrie', 'Solo', 'Bass score'],
    );
    assert.deepEqual(
      names(null, { direction: 'asc', field: 'date' } as never),
      ['Kyrie', 'Solo', 'Bass score'],
    );
  });

  it('says so when nothing matches', () => {
    const none = selectSheetMusicRows(library, { query: 'zz', sort: BY_NAME });

    assert.equal(
      resolveSheetMusicNoResultsMessage(' zz ', none),
      'No sheet music matches “zz”.',
    );
    assert.equal(resolveSheetMusicNoResultsMessage(null, none), null);
    assert.equal(resolveSheetMusicNoResultsMessage('k', library), null);
  });
});
