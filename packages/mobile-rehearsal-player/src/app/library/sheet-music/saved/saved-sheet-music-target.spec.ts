import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LibrarySheetMusic } from '@org/audio-library-models';

import {
  describeSavedSheetMusic,
  findSavedSheetMusicFolderName,
} from './saved-sheet-music-folder';
import {
  createSavedSheetMusicOps,
  resolveSavedSheetMusicTarget,
} from './saved-sheet-music-target';

const AT = '2027-01-01T10:00:00.000Z';
const score: LibrarySheetMusic = {
  id: 'sm-1',
  source: {
    id: 'sm-1',
    label: 'Kyrie',
    location: { kind: 'drive', fileId: 'f-1', name: 'Kyrie.musicxml' },
    format: 'musicxml',
    addedAt: AT,
  },
  createdAt: AT,
};
const museScoreLink: LibrarySheetMusic = {
  ...score,
  id: 'sm-2',
  source: {
    ...score.source,
    id: 'sm-2',
    location: { kind: 'url', url: 'https://musescore.com/user/1/scores/2' },
    format: 'musescore',
  },
};
const placement = {
  fileLinks: [
    {
      id: 'l-1',
      entityId: 'sm-1',
      entityKind: 'sheet-music' as const,
      parentFolderId: 'concert',
    },
    {
      id: 'l-2',
      entityId: 'sm-2',
      entityKind: 'sheet-music' as const,
      parentFolderId: 'root',
    },
  ],
  folders: [
    { id: 'root', name: 'Root', parentFolderId: null, createdAt: AT },
    {
      id: 'concert',
      name: 'Spring concert',
      parentFolderId: 'root',
      createdAt: AT,
    },
  ],
};

describe('resolveSavedSheetMusicTarget', () => {
  it('opens a score in the viewer and a MuseScore page outside', () => {
    const saved = [score, museScoreLink];

    assert.deepEqual(resolveSavedSheetMusicTarget(saved, 'sm-1'), {
      kind: 'viewer',
      sheetMusicId: 'sm-1',
    });
    assert.deepEqual(resolveSavedSheetMusicTarget(saved, 'sm-2'), {
      kind: 'external',
      url: 'https://musescore.com/user/1/scores/2',
    });
    assert.equal(resolveSavedSheetMusicTarget(saved, 'gone'), null);
  });
});

describe('createSavedSheetMusicOps', () => {
  it('writes to the saved record and reports a failed write', async () => {
    const changes: unknown[] = [];
    const ops = createSavedSheetMusicOps({
      change: async (id, change) => changes.push([id, change]) > 0,
      remove: async () => {
        throw new Error('storage is full');
      },
      replaceWithDrive: async () => false,
    });

    assert.equal(await ops.update('sm-1', { label: 'Gloria' }), true);
    assert.deepEqual(changes, [['sm-1', { label: 'Gloria' }]]);
    assert.equal(await ops.remove('sm-1'), false);
  });
});

describe('describeSavedSheetMusic', () => {
  it('names the format and the folder', () => {
    assert.equal(
      describeSavedSheetMusic(score, placement),
      'MusicXML · Spring concert',
    );
    assert.equal(findSavedSheetMusicFolderName('sm-2', placement), 'Library');
    assert.equal(
      describeSavedSheetMusic(score, { fileLinks: [], folders: [] }),
      'MusicXML',
    );
  });
});
