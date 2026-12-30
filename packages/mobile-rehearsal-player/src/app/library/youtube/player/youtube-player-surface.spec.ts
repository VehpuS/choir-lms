import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isYouTubePlayerShown,
  MIN_YOUTUBE_PLAYER_PX,
  OVER_MODALS_LAYER,
  placeYouTubePlayer,
  resolveYouTubeHostLayer,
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
        clipPath: 'none',
      },
    );
  });

  it('clips the player to the part a scrolling area shows', () => {
    const style = resolveYouTubeHostStyle(
      { left: 16, top: 40, width: 358, height: 201 },
      { left: 16, top: 100, width: 358, height: 141 },
    );

    assert.equal(style.clipPath, 'inset(60px 0px 0px 0px)');
    assert.equal(style.height, '201px');
  });

  it('keeps the player off screen and hidden with no slot', () => {
    const style = resolveYouTubeHostStyle(null);

    assert.equal(style.visibility, 'hidden');
    assert.equal(style.width, `${MIN_YOUTUBE_PLAYER_PX}px`);
    assert.ok(Number.parseInt(style.left, 10) < 0);
  });
});

describe('resolveYouTubeHostLayer', () => {
  it('is under the app’s modals, and over them and the slot when asked', () => {
    const modalLayer = 9999;

    assert.ok(resolveYouTubeHostLayer(false) < modalLayer);
    assert.ok(OVER_MODALS_LAYER > modalLayer);
    assert.ok(resolveYouTubeHostLayer(true) > OVER_MODALS_LAYER);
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
