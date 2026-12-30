import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  createYouTubeSource,
  type PlayableItem,
} from '@org/audio-library-models';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react-native/pure';
import { StyleSheet } from 'react-native';

import {
  getFloatingVideoState,
  resetFloatingVideoStore,
  setFloatingVideoWanted,
} from '../../../components/floating-video/floating-video-store';
import { SMALL_PLAYER_COPY, SmallPlayerFrame } from './small-player-frame';
import { PendingClaim } from './slotless-claims';
import { YouTubeSmallPlayer } from './youtube-small-player.web';

const VIDEO = {
  id: 'video',
  source: createYouTubeSource({ name: 'Video', videoId: 'dQw4w9WgXcQ' }),
} as unknown as PlayableItem;
const TRACK = {
  id: 'track',
  source: { mimeType: 'audio/mpeg' },
} as unknown as PlayableItem;
const AREA = { height: 600, width: 400 };

const renderSmallPlayer = ({ hasOwnSlot = false, item = VIDEO } = {}) => {
  let opened = 0;

  render(
    <YouTubeSmallPlayer
      hasOwnSlot={hasOwnSlot}
      item={item}
      onOpenFullPlayer={() => {
        opened += 1;
      }}
    />,
  );

  return { opened: () => opened };
};

/** Tells the area around the small player how large it is. */
const layOut = (area = AREA) => {
  const areas = screen.UNSAFE_root.findAll(
    (node) => typeof node.props['onLayout'] === 'function',
  );

  assert.ok(areas.length > 0, 'the small player has an area to sit in');
  act(() => {
    (areas[0].props['onLayout'] as (event: unknown) => void)({
      nativeEvent: { layout: area },
    });
  });
};

const getOffset = () => {
  const { bottom, right } = StyleSheet.flatten(
    screen.UNSAFE_getByType(SmallPlayerFrame).props.style,
  );

  return { bottom, right };
};

describe('YouTubeSmallPlayer', () => {
  afterEach(() => {
    cleanup();
    act(resetFloatingVideoStore);
  });

  it('shows nothing until a YouTube video is wanted', () => {
    renderSmallPlayer();
    assert.equal(screen.toJSON(), null);
  });

  it('shows nothing for any other track', () => {
    act(() => setFloatingVideoWanted(true));
    renderSmallPlayer({ item: TRACK });
    assert.equal(screen.toJSON(), null);
  });

  it('leaves the video to the playback screen while that shows it', () => {
    act(() => setFloatingVideoWanted(true));
    renderSmallPlayer({ hasOwnSlot: true });

    assert.equal(screen.queryByLabelText(SMALL_PLAYER_COPY.name), null);
  });

  it('sits at the bottom left, and says how high it is', () => {
    act(() => setFloatingVideoWanted(true));
    renderSmallPlayer();
    layOut();

    // 400 wide, less the video, its strip and the margin.
    assert.deepEqual(getOffset(), { bottom: 12, right: 400 - 248 - 12 });
    assert.equal(getFloatingVideoState().cornerBottom, 12);
  });

  it('holds the player from the start, before it knows where it goes', () => {
    act(() => setFloatingVideoWanted(true));
    renderSmallPlayer();
    assert.ok(screen.UNSAFE_getByType(PendingClaim));

    layOut();
    assert.equal(screen.UNSAFE_queryByType(PendingClaim), null);
    assert.ok(screen.getByLabelText(SMALL_PLAYER_COPY.name));
  });

  it('makes room for itself only where there is any', () => {
    act(() => setFloatingVideoWanted(true));
    renderSmallPlayer();
    layOut({ height: 180, width: 400 });

    assert.equal(screen.queryByLabelText(SMALL_PLAYER_COPY.name), null);
    assert.equal(getFloatingVideoState().cornerBottom, null);
  });

  it('opens the playback screen, and closes', () => {
    act(() => setFloatingVideoWanted(true));

    const { opened } = renderSmallPlayer();

    layOut();
    fireEvent.press(screen.getByLabelText(SMALL_PLAYER_COPY.open));
    assert.equal(opened(), 1);

    fireEvent.press(screen.getByLabelText(SMALL_PLAYER_COPY.close));
    assert.equal(getFloatingVideoState().isWanted, false);
    assert.equal(getFloatingVideoState().cornerBottom, null);
    assert.equal(screen.queryByLabelText(SMALL_PLAYER_COPY.name), null);
  });

  it('moves with the arrow keys, and stays there for the session', () => {
    act(() => setFloatingVideoWanted(true));
    renderSmallPlayer();
    layOut();

    const press = (key: string) =>
      act(() => {
        fireEvent(screen.getByLabelText(SMALL_PLAYER_COPY.move), 'keyDown', {
          key,
        });
      });

    press('ArrowUp');
    press('ArrowRight');
    assert.deepEqual(getOffset(), { bottom: 32, right: 120 });

    act(() => setFloatingVideoWanted(false));
    act(() => setFloatingVideoWanted(true));
    layOut();
    assert.deepEqual(getOffset(), { bottom: 32, right: 120 });
  });
});
