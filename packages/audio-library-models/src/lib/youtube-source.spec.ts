import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  YOUTUBE_MIME_TYPE,
  createYouTubeSource,
  getSourceCapabilities,
  getYouTubeVideoId,
  isYouTubeSource,
  parseYouTubeVideoLink,
} from './youtube-source.ts';

const VIDEO = 'dQw4w9WgXcQ';

describe('parseYouTubeVideoLink', () => {
  it('reads the video from every link shape a user pastes', () => {
    for (const link of [
      `https://youtu.be/${VIDEO}?si=abc`,
      `https://www.youtube.com/watch?v=${VIDEO}&t=42s`,
      `https://m.youtube.com/watch?v=${VIDEO}`,
      `https://www.youtube.com/shorts/${VIDEO}`,
      `https://music.youtube.com/watch?v=${VIDEO}&list=RD`,
      `youtube.com/embed/${VIDEO}`,
    ]) {
      assert.equal(parseYouTubeVideoLink(link), VIDEO, link);
    }
  });

  it('refuses a link that names no single video', () => {
    assert.equal(
      parseYouTubeVideoLink('https://www.youtube.com/playlist?list=PL1'),
      undefined,
    );
    assert.equal(parseYouTubeVideoLink('https://vimeo.com/1'), undefined);
    assert.equal(parseYouTubeVideoLink('not a link'), undefined);
  });
});

describe('createYouTubeSource', () => {
  it('makes a saved source with no Drive file, marked by its type', () => {
    const source = createYouTubeSource({
      createdAt: '2026-12-18T00:00:00.000Z',
      durationMs: 213000,
      name: '  Ave verum corpus  ',
      videoId: VIDEO,
    });

    assert.equal(source.id, `youtube:${VIDEO}`);
    assert.equal(source.driveFileId, '');
    assert.equal(source.mimeType, YOUTUBE_MIME_TYPE);
    assert.equal(source.name, 'Ave verum corpus');
    assert.equal(source.youtubeVideoId, VIDEO);
    assert.equal(
      source.webViewLink,
      `https://www.youtube.com/watch?v=${VIDEO}`,
    );
    assert.equal(source.durationMs, 213000);
    assert.deepEqual(source.availability, { status: 'available' });
    assert.equal(isYouTubeSource(source), true);
  });

  it('names a video with no title after its link, and leaves out an unknown length', () => {
    const source = createYouTubeSource({ name: ' ', videoId: VIDEO });

    assert.equal(source.name, `https://www.youtube.com/watch?v=${VIDEO}`);
    assert.equal('durationMs' in source, false);
  });
});

describe('getYouTubeVideoId', () => {
  it('reads the field, then the id, and nothing from a Drive track', () => {
    const source = createYouTubeSource({ name: 'A', videoId: VIDEO });

    assert.equal(getYouTubeVideoId(source), VIDEO);
    assert.equal(
      getYouTubeVideoId({ ...source, youtubeVideoId: undefined }),
      VIDEO,
    );
    assert.equal(
      getYouTubeVideoId({ id: 'drive:1', mimeType: 'audio/mpeg' }),
      undefined,
    );
  });
});

describe('getSourceCapabilities', () => {
  it('allows everything for a Drive track', () => {
    const capabilities = getSourceCapabilities({ mimeType: 'audio/mpeg' });

    assert.ok(Object.values(capabilities).every(({ supported }) => supported));
  });

  it('gives a YouTube track each missing capability with its reason', () => {
    const capabilities = getSourceCapabilities({ mimeType: YOUTUBE_MIME_TYPE });

    for (const [name, capability] of Object.entries(capabilities)) {
      assert.equal(capability.supported, false, name);
      assert.ok(capability.reason, name);
    }

    assert.equal(
      capabilities.waveform.reason,
      'Waveform not available for YouTube',
    );
  });
});
