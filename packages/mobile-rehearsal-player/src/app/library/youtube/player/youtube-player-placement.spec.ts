import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { BrowserWindow } from './browser-dom';
import {
  createYouTubePlayerPlacement,
  YOUTUBE_GLIDE_MS,
  YOUTUBE_OUT_OF_VIEW_GRACE_MS,
  type YouTubeSlotMeasure,
} from './youtube-player-placement';
import type { YouTubeSlotRect } from './youtube-player-surface';

const BIG = { left: 22, top: 180, width: 346, height: 200 };
const CORNER = { left: 12, top: 468, width: 200, height: 200 };

type Place = {
  rect: YouTubeSlotRect | null;
  isOverModals: boolean;
  isScrolledAway: boolean;
};

/** A browser whose frames and clock the test moves on. */
const buildPlacement = ({ reducedMotion = true } = {}) => {
  const placed: Place[] = [];
  let frames: (() => void)[] = [];
  let time = 0;
  const placement = createYouTubePlayerPlacement({
    browser: () =>
      ({
        requestAnimationFrame: (callback: () => void) => frames.push(callback),
      }) as unknown as BrowserWindow,
    now: () => time,
    place: (rect, _visible, options) => {
      placed.push({
        isOverModals: options?.isOverModals ?? false,
        isScrolledAway: options?.isScrolledAway ?? false,
        rect,
      });
    },
    prefersReducedMotion: () => reducedMotion,
  });

  return {
    ...placement,
    frame: (elapsedMs = 16) => {
      const due = frames;

      time += elapsedMs;
      frames = [];
      due.forEach((callback) => callback());
    },
    last: () => placed[placed.length - 1],
    placed,
    waiting: () => frames.length,
  };
};

const at =
  (rect: YouTubeSlotRect): (() => YouTubeSlotMeasure) =>
  () => ({ rect, visible: rect });

describe('createYouTubePlayerPlacement', () => {
  it('gives the player to the highest priority, and back when it goes', () => {
    const player = buildPlacement();

    player.claim({ measure: at(CORNER), priority: 1 });
    assert.deepEqual(player.last().rect, CORNER);

    const release = player.claim({
      isOverModals: true,
      measure: at(BIG),
      priority: 3,
    });

    player.frame();
    assert.deepEqual(player.last().rect, BIG);
    assert.equal(player.last().isOverModals, true);
    release();
    player.frame();
    assert.deepEqual(player.last().rect, CORNER);
    assert.equal(player.last().isOverModals, false);
  });

  it('hands over between slots that swap in one update without hiding it', () => {
    const player = buildPlacement();
    const release = player.claim({ measure: at(BIG), priority: 2 });

    release();
    player.claim({ measure: at(CORNER), priority: 1 });
    player.frame();

    assert.ok(player.placed.every(({ rect }) => rect !== null));
    assert.deepEqual(player.last().rect, CORNER);
  });

  it('stays where it is until its new slot is laid out', () => {
    const player = buildPlacement();
    let measured: YouTubeSlotMeasure | null = null;
    const release = player.claim({ measure: at(BIG), priority: 2 });

    release();
    player.claim({ measure: () => measured, priority: 1 });
    player.frame();
    player.frame(1000);
    assert.deepEqual(player.last().rect, BIG);

    measured = { rect: CORNER, visible: CORNER };
    player.frame();
    assert.deepEqual(player.last().rect, CORNER);
    assert.ok(player.placed.every(({ rect }) => rect !== null));
  });

  it('puts the player away once no slot is left, and stops following', () => {
    const player = buildPlacement();
    const release = player.claim({ measure: at(BIG), priority: 2 });

    release();
    player.frame();

    assert.deepEqual(player.last(), {
      isOverModals: false,
      isScrolledAway: false,
      rect: null,
    });
    assert.equal(player.waiting(), 0);
  });

  it('puts it away, to carry on later, while a claim waits for room', () => {
    const player = buildPlacement();

    player.claim({ measure: at(CORNER), priority: 1 });

    const release = player.claim({ measure: () => 'wait', priority: 3 });

    player.frame();
    assert.equal(player.last().rect, null);
    assert.equal(player.last().isScrolledAway, true);
    release();
    player.frame();
    assert.deepEqual(player.last().rect, CORNER);
  });

  it('keeps the video while a slot slides in, and hides one that stays away', () => {
    const player = buildPlacement();
    let visible: YouTubeSlotRect | null = null;
    const release = player.claim({ measure: at(CORNER), priority: 1 });

    release();
    player.claim({ measure: () => ({ rect: BIG, visible }), priority: 2 });
    player.frame();
    assert.deepEqual(player.last().rect, CORNER);

    visible = BIG;
    player.frame();
    assert.deepEqual(player.last().rect, BIG);

    visible = null;
    player.frame();
    assert.deepEqual(player.last().rect, BIG);
    player.frame(YOUTUBE_OUT_OF_VIEW_GRACE_MS);
    assert.equal(player.last().rect, null);
    assert.equal(player.last().isScrolledAway, true);
  });

  it('glides between slots, never smaller than the smaller one', () => {
    const player = buildPlacement({ reducedMotion: false });
    const release = player.claim({ measure: at(BIG), priority: 2 });

    release();
    player.claim({ measure: at(CORNER), priority: 1 });
    player.frame();
    player.frame(YOUTUBE_GLIDE_MS / 2);

    const halfway = player.last().rect;

    assert.ok(halfway && halfway.width > 200 && halfway.width < 346);
    assert.ok(halfway && halfway.height >= 200);
    player.frame(YOUTUBE_GLIDE_MS);
    assert.deepEqual(player.last().rect, CORNER);
  });

  it('leaves the player alone while nothing moves', () => {
    const player = buildPlacement();

    player.claim({ measure: at(CORNER), priority: 1 });
    player.frame();
    player.frame();

    assert.equal(player.placed.length, 1);
  });
});
