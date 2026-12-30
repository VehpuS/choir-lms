import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  FLOATING_VIDEO_HEIGHT,
  FLOATING_VIDEO_ROOM,
  getFloatingFrameWidth,
  getFloatingVideoWidth,
  resolvePlaceBesidePopover,
  resolveToastBottom,
  resolveVideoRoomAboveSheet,
} from './floating-video-model';

const PHONE = { height: 844, width: 390 };
const SHORT_PHONE = { height: 667, width: 375 };
const DESKTOP = { height: 900, width: 1440 };

describe('getFloatingVideoWidth', () => {
  it('is YouTube’s least size on a phone, upright or on its side', () => {
    assert.equal(getFloatingVideoWidth(PHONE), 200);
    assert.equal(getFloatingVideoWidth({ height: 390, width: 844 }), 200);
  });

  it('is 16:9 at the same height in a big window', () => {
    assert.equal(getFloatingVideoWidth(DESKTOP), 356);
  });
});

describe('resolveVideoRoomAboveSheet', () => {
  it('leaves no room without a video to show', () => {
    assert.equal(
      resolveVideoRoomAboveSheet({
        isWanted: false,
        keyboardInset: 0,
        windowHeight: PHONE.height,
      }),
      0,
    );
  });

  it('leaves the video’s height and its margins', () => {
    assert.equal(
      resolveVideoRoomAboveSheet({
        isWanted: true,
        keyboardInset: 0,
        windowHeight: SHORT_PHONE.height,
      }),
      FLOATING_VIDEO_ROOM,
    );
  });

  it('gives the sheet all the room when a keyboard leaves too little', () => {
    assert.equal(
      resolveVideoRoomAboveSheet({
        isWanted: true,
        keyboardInset: 300,
        windowHeight: SHORT_PHONE.height,
      }),
      0,
    );
  });
});

describe('resolvePlaceBesidePopover', () => {
  const area = { left: 0, top: 47, width: 390, height: 763 };
  const frameWidth = getFloatingFrameWidth(PHONE);
  const corner = {
    left: 12,
    top: 468,
    width: frameWidth,
    height: FLOATING_VIDEO_HEIGHT,
  };

  it('leaves the video where it is when the popover is clear of it', () => {
    assert.equal(
      resolvePlaceBesidePopover({
        area,
        current: corner,
        frameWidth,
        popover: { left: 84, top: 60, width: 286, height: 300 },
      }),
      'stay',
    );
    assert.equal(
      resolvePlaceBesidePopover({
        area,
        current: null,
        frameWidth,
        popover: corner,
      }),
      'stay',
    );
  });

  it('moves it to the top for a menu that opens up from the tab bar', () => {
    const place = resolvePlaceBesidePopover({
      area,
      current: corner,
      frameWidth,
      popover: { left: 117, top: 516, width: 268, height: 232 },
    });

    assert.deepEqual(place, {
      left: 8,
      top: 55,
      width: frameWidth,
      height: FLOATING_VIDEO_HEIGHT,
    });
  });

  it('moves it to the bottom for a menu that opens down over it', () => {
    const place = resolvePlaceBesidePopover({
      area,
      current: { left: 22, top: 200, width: 346, height: 200 },
      frameWidth,
      popover: { left: 100, top: 110, width: 268, height: 232 },
    });

    assert.ok(typeof place === 'object' && place.top === 602, String(place));
  });

  it('waits when no corner is free', () => {
    assert.equal(
      resolvePlaceBesidePopover({
        area: { left: 0, top: 0, width: 375, height: 667 },
        current: corner,
        frameWidth,
        popover: { left: 69, top: 62, width: 286, height: 460 },
      }),
      'wait',
    );
  });
});

describe('resolveToastBottom', () => {
  it('keeps the toast’s place with no video in the corner', () => {
    assert.equal(
      resolveToastBottom({
        toastBottom: 76,
        toastRoom: 100,
        videoBottom: null,
      }),
      76,
    );
  });

  it('puts it above a video in the corner, and leaves one dragged away', () => {
    assert.equal(
      resolveToastBottom({ toastBottom: 76, toastRoom: 100, videoBottom: 12 }),
      220,
    );
    assert.equal(
      resolveToastBottom({ toastBottom: 76, toastRoom: 100, videoBottom: 300 }),
      76,
    );
  });
});
