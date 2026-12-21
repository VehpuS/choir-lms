import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseYouTubeVideoSize,
  persistYouTubeVideoSize,
  restoreYouTubeVideoSize,
  YOUTUBE_VIDEO_SIZE_STORAGE_KEY,
} from './youtube-video-size';

const memoryStorage = () => {
  const values = new Map<string, string>();

  return {
    getItem: async (key: string) => values.get(key) ?? null,
    setItem: async (key: string, value: string) => {
      values.set(key, value);
    },
    values,
  };
};

describe('YouTube video size', () => {
  it('keeps the large video unless small was chosen', () => {
    assert.equal(parseYouTubeVideoSize(null), 'large');
    assert.equal(parseYouTubeVideoSize('nonsense'), 'large');
    assert.equal(parseYouTubeVideoSize('small'), 'small');
  });

  it('remembers the choice on this device', async () => {
    const storage = memoryStorage();

    assert.equal(await restoreYouTubeVideoSize(storage), 'large');
    await persistYouTubeVideoSize('small', storage);
    assert.equal(storage.values.get(YOUTUBE_VIDEO_SIZE_STORAGE_KEY), 'small');
    assert.equal(await restoreYouTubeVideoSize(storage), 'small');
  });
});
