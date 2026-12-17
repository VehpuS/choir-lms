import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getSpotifyEmbedUrl,
  getYouTubeEmbedUrl,
  parseSpotifyLink,
  parseYouTubeLink,
  splitLink,
} from './streaming-links.ts';

const VIDEO_ID = 'dQw4w9WgXcQ';

describe('parseYouTubeLink', () => {
  it('reads the video id from every common YouTube link shape', () => {
    const links = [
      `https://www.youtube.com/watch?v=${VIDEO_ID}`,
      `https://youtube.com/watch?feature=share&v=${VIDEO_ID}&t=42s`,
      `https://m.youtube.com/watch?v=${VIDEO_ID}`,
      `https://youtu.be/${VIDEO_ID}?si=abc`,
      `https://www.youtube.com/shorts/${VIDEO_ID}`,
      `https://www.youtube.com/embed/${VIDEO_ID}`,
      `https://www.youtube-nocookie.com/embed/${VIDEO_ID}`,
      `https://www.youtube.com/live/${VIDEO_ID}`,
      `  https://www.youtube.com/watch?v=${VIDEO_ID}#comments  `,
    ];

    for (const link of links) {
      assert.deepEqual(
        parseYouTubeLink(link),
        { service: 'youtube', videoId: VIDEO_ID },
        link,
      );
    }
  });

  it('marks YouTube Music links', () => {
    assert.deepEqual(
      parseYouTubeLink(
        `https://music.youtube.com/watch?v=${VIDEO_ID}&list=RDAMVM`,
      ),
      { service: 'youtube-music', videoId: VIDEO_ID },
    );
  });

  it('keeps a YouTube page that names no single video, without an id', () => {
    assert.deepEqual(
      parseYouTubeLink('https://www.youtube.com/playlist?list=PL123'),
      { service: 'youtube' },
    );
    assert.deepEqual(
      parseYouTubeLink('https://www.youtube.com/watch?v=tooshort'),
      { service: 'youtube' },
    );
  });

  it('refuses other sites and non-links', () => {
    assert.equal(
      parseYouTubeLink('https://notyoutube.com/watch?v=x'),
      undefined,
    );
    assert.equal(
      parseYouTubeLink('https://youtube.com.evil.example/'),
      undefined,
    );
    assert.equal(parseYouTubeLink(VIDEO_ID), undefined);
    assert.equal(parseYouTubeLink('javascript:alert(1)'), undefined);
  });
});

describe('parseSpotifyLink', () => {
  it('reads web links, localised web links and URIs', () => {
    const expected = {
      service: 'spotify',
      entity: 'track',
      id: '4uLU6hMCjMI75M1A2tKUQC',
    };

    assert.deepEqual(
      parseSpotifyLink(
        'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=123',
      ),
      expected,
    );
    assert.deepEqual(
      parseSpotifyLink(
        'https://open.spotify.com/intl-de/track/4uLU6hMCjMI75M1A2tKUQC',
      ),
      expected,
    );
    assert.deepEqual(
      parseSpotifyLink('spotify:track:4uLU6hMCjMI75M1A2tKUQC'),
      expected,
    );
  });

  it('reads albums and playlists', () => {
    assert.deepEqual(
      parseSpotifyLink('https://open.spotify.com/album/abc123'),
      {
        service: 'spotify',
        entity: 'album',
        id: 'abc123',
      },
    );
    assert.equal(
      parseSpotifyLink('https://open.spotify.com/playlist/xyz')?.entity,
      'playlist',
    );
  });

  it('refuses other Spotify pages and other sites', () => {
    assert.equal(parseSpotifyLink('https://open.spotify.com/'), undefined);
    assert.equal(parseSpotifyLink('https://spotify.com/track/abc'), undefined);
    assert.equal(parseSpotifyLink('https://example.com/track/abc'), undefined);
  });
});

describe('splitLink', () => {
  it('lowercases the host and drops user info and port', () => {
    assert.deepEqual(splitLink('HTTPS://user@Example.COM:8080/a/b?c=d#e'), {
      scheme: 'https',
      host: 'example.com',
      pathname: '/a/b',
      query: 'c=d',
    });
  });

  it('refuses links with spaces and non-http schemes', () => {
    assert.equal(splitLink('https://exa mple.com'), undefined);
    assert.equal(splitLink('ftp://example.com'), undefined);
  });
});

describe('embed addresses', () => {
  it('uses the privacy-enhanced YouTube host and the Spotify embed path', () => {
    assert.equal(
      getYouTubeEmbedUrl(VIDEO_ID),
      `https://www.youtube-nocookie.com/embed/${VIDEO_ID}`,
    );
    assert.equal(
      getSpotifyEmbedUrl({ entity: 'album', id: 'abc' }),
      'https://open.spotify.com/embed/album/abc',
    );
  });
});
