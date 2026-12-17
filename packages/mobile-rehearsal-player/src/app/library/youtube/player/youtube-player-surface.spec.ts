import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isYouTubePlayerShown,
  MIN_YOUTUBE_PLAYER_PX,
  placeYouTubePlayer,
  resolveYouTubeHostStyle,
  subscribeYouTubePlayerVisibility,
} from './youtube-player-surface';

describe('resolveYouTubeHostStyle', () => {
  it('lays the player over the slot, at least 200 by 200', () => {
    assert.deepEqual(
      resolveYouTubeHostStyle({ left: 10.4, top: 80, width: 320, height: 150 }),
      {
        left: '10px',
        top: '80px',
        width: '320px',
        height: `${MIN_YOUTUBE_PLAYER_PX}px`,
        visibility: 'visible',
      },
    );
  });

  it('keeps the player off screen and hidden with no slot', () => {
    const style = resolveYouTubeHostStyle(null);

    assert.equal(style.visibility, 'hidden');
    assert.equal(style.width, `${MIN_YOUTUBE_PLAYER_PX}px`);
    assert.ok(Number.parseInt(style.left, 10) < 0);
  });
});

describe('placeYouTubePlayer', () => {
  it('tells listeners when the player comes on screen and goes off it', () => {
    const seen: boolean[] = [];
    const stop = subscribeYouTubePlayerVisibility((shown) => seen.push(shown));
    const rect = { left: 0, top: 0, width: 300, height: 200 };

    placeYouTubePlayer(rect);
    placeYouTubePlayer({ ...rect, top: 40 });
    assert.equal(isYouTubePlayerShown(), true);
    placeYouTubePlayer(null);
    stop();
    placeYouTubePlayer(rect);

    assert.deepEqual(seen, [true, false]);
    placeYouTubePlayer(null);
  });
});
