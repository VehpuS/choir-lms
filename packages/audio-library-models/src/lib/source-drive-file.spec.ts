import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { COMPOSITE_MIME_TYPE } from './composite-playable.ts';
import { hasDriveFile } from './source-drive-file.ts';
import { YOUTUBE_MIME_TYPE } from './youtube-source.ts';

describe('hasDriveFile', () => {
  it('is true for a Drive track and false for a composite or a YouTube video', () => {
    assert.equal(hasDriveFile({ mimeType: 'audio/mpeg' }), true);
    assert.equal(hasDriveFile({ mimeType: COMPOSITE_MIME_TYPE }), false);
    assert.equal(hasDriveFile({ mimeType: YOUTUBE_MIME_TYPE }), false);
  });
});
