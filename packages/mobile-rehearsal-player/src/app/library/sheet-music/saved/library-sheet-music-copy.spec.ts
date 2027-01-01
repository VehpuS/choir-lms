import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { LibrarySheetMusic } from '@org/audio-library-models';

import { createUploadedAddition } from '../drive-picker/model';
import { toSavedNote } from './library-sheet-music-copy';

const saved: LibrarySheetMusic = {
  id: 'sm-1',
  source: {
    id: 'sm-1',
    label: 'Kyrie',
    location: { kind: 'drive', fileId: 'f-1', name: 'Kyrie.pdf' },
    format: 'pdf',
    addedAt: '2027-01-01T10:00:00.000Z',
  },
  createdAt: '2027-01-01T10:00:00.000Z',
};

describe('toSavedNote', () => {
  it('names the folder and offers to open it', () => {
    assert.deepEqual(
      toSavedNote(
        { isInFolder: true, saved, status: 'saved' },
        { id: 'a', name: 'Concert' },
      ),
      {
        action: { folderId: 'a', label: 'View in folder' },
        message: 'Kyrie was saved in Concert.',
        title: 'Saved to your library',
      },
    );
  });

  it('says where the score is when the folder could not take it', () => {
    assert.deepEqual(
      toSavedNote(
        { isInFolder: false, saved, status: 'saved' },
        { id: 'a', name: 'Concert' },
      ),
      {
        message:
          'Kyrie could not be put in Concert, so it is at the top of your library.',
        title: 'Saved to your library',
      },
    );
  });

  it('says what the library calls a file it already has', () => {
    assert.deepEqual(
      toSavedNote({ saved, status: 'exists' }, { name: 'Library' }),
      {
        message: 'Already in your library as Kyrie.',
        title: 'Nothing added',
      },
    );
  });
});

describe('createUploadedAddition', () => {
  it('takes a score and refuses a file the app cannot use', () => {
    assert.deepEqual(
      createUploadedAddition({ fileId: 'f', name: 'Gloria_alto.mxl' }),
      {
        format: 'musicxml',
        label: 'Gloria alto',
        location: { fileId: 'f', kind: 'drive', name: 'Gloria_alto.mxl' },
      },
    );
    assert.equal(
      createUploadedAddition({ fileId: 'f', name: 'notes.docx' }),
      null,
    );
  });
});
