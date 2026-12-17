import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DEVICE_TRACK_MAX_BYTES,
  buildDeviceTrackAccept,
  checkDeviceTrackFile,
  describeDeviceTrackHelp,
  describeDeviceTrackRefusal,
  type DeviceTrackFile,
} from './device-track-file-model';

const file = (overrides: Partial<DeviceTrackFile> = {}): DeviceTrackFile => ({
  mimeType: 'audio/mpeg',
  name: 'Alto part.mp3',
  readRange: async () => new Uint8Array(),
  size: 1024,
  ...overrides,
});

describe('checkDeviceTrackFile', () => {
  it('accepts an audio file the player plays', () => {
    const check = checkDeviceTrackFile(file());

    assert.equal(check.status, 'accepted');
    assert.equal(check.status === 'accepted' && check.mimeType, 'audio/mpeg');
  });

  it('gives a type from the extension when the browser reports none', () => {
    const check = checkDeviceTrackFile(
      file({ mimeType: '', name: 'Tenor.FLAC' }),
    );

    assert.equal(check.status === 'accepted' && check.mimeType, 'audio/flac');
  });

  it('refuses a file the player cannot play, even with an audio type', () => {
    assert.deepEqual(
      checkDeviceTrackFile(file({ mimeType: 'audio/x-ms-wma', name: 'a.wma' })),
      { reason: 'unsupported-type', status: 'refused' },
    );
    assert.deepEqual(
      checkDeviceTrackFile(file({ mimeType: 'video/mp4', name: 'clip.mp4' })),
      { reason: 'unsupported-type', status: 'refused' },
    );
  });

  it('goes by the type when the name has no extension', () => {
    assert.equal(
      checkDeviceTrackFile(file({ mimeType: 'audio/ogg', name: 'voice memo' }))
        .status,
      'accepted',
    );
    assert.equal(
      checkDeviceTrackFile(file({ mimeType: '', name: 'voice memo' })).status,
      'refused',
    );
  });

  it('refuses an empty file and one over the limit', () => {
    assert.deepEqual(checkDeviceTrackFile(file({ size: 0 })), {
      reason: 'empty',
      status: 'refused',
    });
    assert.deepEqual(
      checkDeviceTrackFile(file({ size: DEVICE_TRACK_MAX_BYTES + 1 })),
      { reason: 'too-large', status: 'refused' },
    );
    assert.equal(
      checkDeviceTrackFile(file({ size: DEVICE_TRACK_MAX_BYTES })).status,
      'accepted',
    );
  });
});

describe('device track copy', () => {
  it('lists the supported extensions for the chooser and the help line', () => {
    assert.equal(buildDeviceTrackAccept(['mp3', 'wav']), '.mp3,.wav');
    assert.equal(
      describeDeviceTrackHelp({ extensions: ['mp3', 'wav'], mimeTypes: [] }),
      'MP3 or WAV, up to 200 MB. It is saved to your Google Drive, then added to the library.',
    );
  });

  it('says what to choose instead', () => {
    assert.equal(
      describeDeviceTrackRefusal('unsupported-type', {
        extensions: ['mp3', 'm4a', 'wav'],
        mimeTypes: [],
      }),
      'Choose an audio file: MP3, M4A or WAV.',
    );
    assert.equal(
      describeDeviceTrackRefusal('too-large'),
      'Files over 200 MB cannot be added here.',
    );
  });
});
