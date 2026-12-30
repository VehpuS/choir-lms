import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FLOATING_VIDEO_ROOM } from '../../../components/floating-video/floating-video-model';
import { isQueueAdvance, resolveSmallPlayerMode } from './small-player-model';

const SHELL = {
  hasOwnSlot: false,
  isWanted: true,
  roomAboveSheet: FLOATING_VIDEO_ROOM,
  surface: null,
} as const;

describe('resolveSmallPlayerMode', () => {
  it('sits in the corner of the shell, unless a slot shows the video', () => {
    assert.equal(resolveSmallPlayerMode(SHELL), 'corner');
    assert.equal(
      resolveSmallPlayerMode({ ...SHELL, hasOwnSlot: true }),
      'none',
    );
  });

  it('shows nothing for a video that is not wanted', () => {
    assert.equal(resolveSmallPlayerMode({ ...SHELL, isWanted: false }), 'none');
    assert.equal(
      resolveSmallPlayerMode({ ...SHELL, isWanted: false, surface: 'sheet' }),
      'none',
    );
  });

  it('keeps clear of what is open, also when the playback screen is', () => {
    for (const hasOwnSlot of [false, true]) {
      const over = { ...SHELL, hasOwnSlot };

      assert.equal(
        resolveSmallPlayerMode({ ...over, surface: 'sheet' }),
        'above-sheet',
      );
      assert.equal(
        resolveSmallPlayerMode({ ...over, surface: 'side-sheet' }),
        'beside-sheet',
      );
      assert.equal(
        resolveSmallPlayerMode({ ...over, surface: 'viewer' }),
        'window',
      );
      assert.equal(
        resolveSmallPlayerMode({ ...over, surface: 'keyboard' }),
        'window-top',
      );
    }
  });

  it('waits where there is no room', () => {
    assert.equal(
      resolveSmallPlayerMode({ ...SHELL, roomAboveSheet: 0, surface: 'sheet' }),
      'wait',
    );
    assert.equal(
      resolveSmallPlayerMode({
        ...SHELL,
        hasOwnSlot: true,
        isWanted: false,
        surface: 'blocking',
      }),
      'wait',
    );
  });
});

describe('isQueueAdvance', () => {
  const queue = [{ id: 'a' }, { id: 'b' }];

  it('is one while the list stays the same', () => {
    assert.equal(isQueueAdvance(queue, queue), true);
  });

  it('is none for a new list, the first one, or no list', () => {
    assert.equal(isQueueAdvance(queue, [...queue]), false);
    assert.equal(isQueueAdvance(null, queue), false);
    assert.equal(isQueueAdvance(null, null), false);
  });
});
