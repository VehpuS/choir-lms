import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createDeviceTrackSource } from './device-track-source';

const file = {
  file: {
    mimeType: 'audio/mpeg',
    name: 'Alto part.mp3',
    readRange: async () => new Uint8Array(),
    size: 2048,
  },
  mimeType: 'audio/mpeg',
  status: 'accepted' as const,
};

describe('createDeviceTrackSource', () => {
  it('makes a playable Drive track named after the file', () => {
    const source = createDeviceTrackSource({
      file,
      now: new Date('2026-12-18T00:00:00.000Z'),
      target: { folderId: 'folder-1', folderName: 'Rehearsals' },
      uploaded: {
        id: 'drive-1',
        mimeType: 'audio/mpeg',
        name: 'Alto part.mp3',
      },
    });

    assert.equal(source.id, 'drive:drive-1');
    assert.equal(source.provider, 'google-drive');
    assert.equal(source.name, 'Alto part');
    assert.equal(source.extension, 'mp3');
    assert.equal(source.sizeBytes, 2048);
    assert.equal(source.locationLabel, 'Rehearsals');
    assert.deepEqual(source.availability, { status: 'available' });
    assert.equal(source.createdAt, '2026-12-18T00:00:00.000Z');
  });

  it('keeps a name with no extension, and the checked type when Drive gives none', () => {
    const source = createDeviceTrackSource({
      file,
      uploaded: { id: 'drive-2', name: 'Voice memo' },
    });

    assert.equal(source.name, 'Voice memo');
    assert.equal(source.mimeType, 'audio/mpeg');
    assert.equal(source.locationLabel, undefined);
  });
});
