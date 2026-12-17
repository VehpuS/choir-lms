import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  MAX_ORIGINAL_RECORDING_LABEL_LENGTH,
  MAX_ORIGINAL_RECORDING_LINKS,
  addToOriginalRecordingLinks,
  getDefaultOriginalRecordingLabel,
  getOriginalRecordingEmbedUrl,
  parseOriginalRecordingLinks,
  parseOriginalRecordingUrl,
  removeFromOriginalRecordingLinks,
  renameInOriginalRecordingLinks,
  type OriginalRecordingLink,
} from './original-recording-link.ts';

const ADDED_AT = '2026-12-18T00:00:00.000Z';
const VIDEO_ID = 'dQw4w9WgXcQ';

const add = (
  current: readonly OriginalRecordingLink[],
  url: string,
  label?: string,
) => {
  const result = addToOriginalRecordingLinks(
    current,
    { url, ...(label === undefined ? {} : { label }) },
    { id: `link-${current.length}`, addedAt: ADDED_AT },
  );

  assert.equal(result.status, 'added', url);

  return result.status === 'added' ? result.links : [];
};

describe('parseOriginalRecordingUrl', () => {
  it('rewrites a YouTube link to its watch page and keeps an embed', () => {
    assert.deepEqual(
      parseOriginalRecordingUrl(`https://youtu.be/${VIDEO_ID}?si=tracking`),
      {
        status: 'ok',
        url: `https://www.youtube.com/watch?v=${VIDEO_ID}`,
        service: 'youtube',
        embed: { kind: 'youtube', videoId: VIDEO_ID },
      },
    );
  });

  it('keeps YouTube Music on its own host', () => {
    const parsed = parseOriginalRecordingUrl(
      `https://music.youtube.com/watch?v=${VIDEO_ID}&list=RD`,
    );

    assert.equal(parsed.status, 'ok');
    assert.equal(
      parsed.status === 'ok' ? parsed.url : '',
      `https://music.youtube.com/watch?v=${VIDEO_ID}`,
    );
    assert.equal(parsed.status === 'ok' ? parsed.service : '', 'youtube-music');
  });

  it('rewrites a Spotify URI to its open page', () => {
    assert.deepEqual(parseOriginalRecordingUrl('spotify:track:abc123'), {
      status: 'ok',
      url: 'https://open.spotify.com/track/abc123',
      service: 'spotify',
      embed: { kind: 'spotify', entity: 'track', id: 'abc123' },
    });
  });

  it('keeps a YouTube playlist page as a link with no embed', () => {
    assert.deepEqual(
      parseOriginalRecordingUrl('https://www.youtube.com/playlist?list=PL1'),
      {
        status: 'ok',
        url: 'https://www.youtube.com/playlist?list=PL1',
        service: 'youtube',
      },
    );
  });

  it('keeps any other web link as typed, and refuses text that is not a link', () => {
    assert.deepEqual(
      parseOriginalRecordingUrl(' https://bandcamp.example/track/song '),
      {
        status: 'ok',
        url: 'https://bandcamp.example/track/song',
        service: 'web',
      },
    );
    assert.deepEqual(parseOriginalRecordingUrl('my favourite song'), {
      status: 'refused',
    });
  });
});

describe('labels', () => {
  it('names the service, or the site without www', () => {
    assert.equal(getDefaultOriginalRecordingLabel('youtube', ''), 'YouTube');
    assert.equal(
      getDefaultOriginalRecordingLabel('youtube-music', ''),
      'YouTube Music',
    );
    assert.equal(getDefaultOriginalRecordingLabel('spotify', ''), 'Spotify');
    assert.equal(
      getDefaultOriginalRecordingLabel('web', 'https://www.example.com/a'),
      'example.com',
    );
  });
});

describe('addToOriginalRecordingLinks', () => {
  it('adds with the default label, or the given one trimmed', () => {
    const links = add([], `https://youtu.be/${VIDEO_ID}`);
    const labelled = add(links, 'spotify:track:abc', '  Studio   version ');

    assert.equal(links[0]?.label, 'YouTube');
    assert.equal(labelled[1]?.label, 'Studio version');
    assert.equal(labelled.length, 2);
  });

  it('refuses the same recording twice, even written differently', () => {
    const links = add([], `https://www.youtube.com/watch?v=${VIDEO_ID}`);

    assert.deepEqual(
      addToOriginalRecordingLinks(links, {
        url: `https://youtu.be/${VIDEO_ID}`,
      }),
      { status: 'duplicate' },
    );
  });

  it('refuses a sixth link and text that is not a link', () => {
    let links: OriginalRecordingLink[] = [];

    for (let index = 0; index < MAX_ORIGINAL_RECORDING_LINKS; index += 1) {
      links = add(links, `https://example.com/${index}`);
    }

    assert.deepEqual(
      addToOriginalRecordingLinks(links, { url: 'https://example.com/extra' }),
      { status: 'full' },
    );
    assert.deepEqual(addToOriginalRecordingLinks([], { url: 'not a link' }), {
      status: 'refused',
    });
  });
});

describe('rename and remove', () => {
  it('renames one link and keeps the old label when the new one is blank', () => {
    const links = add(
      add([], 'https://example.com/a'),
      'https://example.com/b',
    );
    const renamed = renameInOriginalRecordingLinks(links, 'link-0', 'Live');

    assert.equal(renamed[0]?.label, 'Live');
    assert.equal(renamed[1]?.label, 'example.com');
    assert.equal(
      renameInOriginalRecordingLinks(renamed, 'link-0', '   ')[0]?.label,
      'Live',
    );
  });

  it('removes one link by id', () => {
    const links = add(
      add([], 'https://example.com/a'),
      'https://example.com/b',
    );

    assert.deepEqual(
      removeFromOriginalRecordingLinks(links, 'link-0').map((link) => link.id),
      ['link-1'],
    );
  });
});

describe('parseOriginalRecordingLinks', () => {
  it('re-derives the service and embed from the stored URL', () => {
    const parsed = parseOriginalRecordingLinks([
      {
        id: 'a',
        url: `https://youtu.be/${VIDEO_ID}`,
        service: 'web',
        label: 'Original',
        addedAt: ADDED_AT,
      },
    ]);

    assert.deepEqual(parsed, [
      {
        id: 'a',
        url: `https://www.youtube.com/watch?v=${VIDEO_ID}`,
        service: 'youtube',
        label: 'Original',
        embed: { kind: 'youtube', videoId: VIDEO_ID },
        addedAt: ADDED_AT,
      },
    ]);
  });

  it('drops unusable entries and repeats, caps the list, and clips labels', () => {
    const stored = [
      { id: 'bad', url: 'nope', addedAt: ADDED_AT },
      { id: '', url: 'https://example.com/x', addedAt: ADDED_AT },
      'junk',
      ...Array.from({ length: 7 }, (_, index) => ({
        id: `ok-${index}`,
        url: `https://example.com/${index % 6}`,
        label: 'x'.repeat(MAX_ORIGINAL_RECORDING_LABEL_LENGTH + 10),
        addedAt: ADDED_AT,
      })),
    ];
    const parsed = parseOriginalRecordingLinks(stored) ?? [];

    assert.equal(parsed.length, MAX_ORIGINAL_RECORDING_LINKS);
    assert.deepEqual(
      parsed.map((link) => link.id),
      ['ok-0', 'ok-1', 'ok-2', 'ok-3', 'ok-4'],
    );
    assert.equal(parsed[0]?.label.length, MAX_ORIGINAL_RECORDING_LABEL_LENGTH);
  });

  it('is undefined for an empty or missing list', () => {
    assert.equal(parseOriginalRecordingLinks([]), undefined);
    assert.equal(parseOriginalRecordingLinks(undefined), undefined);
  });
});

describe('getOriginalRecordingEmbedUrl', () => {
  it('builds the embed address for each service', () => {
    assert.equal(
      getOriginalRecordingEmbedUrl({ kind: 'youtube', videoId: VIDEO_ID }),
      `https://www.youtube-nocookie.com/embed/${VIDEO_ID}`,
    );
    assert.equal(
      getOriginalRecordingEmbedUrl({
        kind: 'spotify',
        entity: 'track',
        id: 'abc',
      }),
      'https://open.spotify.com/embed/track/abc',
    );
  });
});
