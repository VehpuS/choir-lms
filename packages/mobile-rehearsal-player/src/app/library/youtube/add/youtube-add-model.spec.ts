import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildYouTubeOEmbedUrl,
  checkYouTubeLink,
  fetchYouTubeTitle,
  hasSeenYouTubeNotice,
  markYouTubeNoticeSeen,
  type YouTubeTitleFetch,
} from './youtube-add-model';

const answer =
  (body: unknown, ok = true): YouTubeTitleFetch =>
  async () => ({ ok, json: async () => body });

describe('checkYouTubeLink', () => {
  it('reads the video from the links YouTube shares', () => {
    for (const link of [
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30',
      'https://music.youtube.com/watch?v=dQw4w9WgXcQ',
      'youtube.com/shorts/dQw4w9WgXcQ',
    ]) {
      assert.deepEqual(checkYouTubeLink(link), {
        status: 'ok',
        videoId: 'dQw4w9WgXcQ',
      });
    }
  });

  it('says nothing for an empty field and explains a link to something else', () => {
    assert.deepEqual(checkYouTubeLink('  '), { status: 'empty' });
    assert.equal(
      checkYouTubeLink('https://open.spotify.com/track/abc').status,
      'invalid',
    );
  });
});

describe('fetchYouTubeTitle', () => {
  it('asks oEmbed about the watch link', () => {
    assert.equal(
      buildYouTubeOEmbedUrl('dQw4w9WgXcQ'),
      'https://www.youtube.com/oembed?format=json&url=https%3A%2F%2Fwww.youtube.com%2Fwatch%3Fv%3DdQw4w9WgXcQ',
    );
  });

  it('returns the title, or null when YouTube does not give one', async () => {
    assert.equal(
      await fetchYouTubeTitle('dQw4w9WgXcQ', answer({ title: ' Ave verum ' })),
      'Ave verum',
    );
    assert.equal(
      await fetchYouTubeTitle('dQw4w9WgXcQ', answer({}, false)),
      null,
    );
    assert.equal(
      await fetchYouTubeTitle('dQw4w9WgXcQ', async () => {
        throw new Error('offline');
      }),
      null,
    );
  });

  it('gives up when YouTube is slow', async () => {
    const slow: YouTubeTitleFetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(new Error('abort')));
      });

    assert.equal(await fetchYouTubeTitle('dQw4w9WgXcQ', slow, 5), null);
  });
});

describe('the YouTube notice', () => {
  it('is remembered once read', () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
    };

    assert.equal(hasSeenYouTubeNotice(storage), false);
    markYouTubeNoticeSeen(storage);
    assert.equal(hasSeenYouTubeNotice(storage), true);
    assert.equal(hasSeenYouTubeNotice(null), false);
  });
});
