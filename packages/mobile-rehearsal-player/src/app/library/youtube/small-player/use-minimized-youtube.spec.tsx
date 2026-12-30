import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  createYouTubeSource,
  type PlayableItem,
} from '@org/audio-library-models';
import { act, cleanup, renderHook } from '@testing-library/react-native/pure';

import {
  getFloatingVideoState,
  openVideoSurface,
  resetFloatingVideoStore,
} from '../../../components/floating-video/floating-video-store';
import type { PlaylistPlaybackSession } from '../../playlists/utils/saved-playlist-playback-view-model';
import { useMinimizedYouTube } from './use-minimized-youtube';

const video = (id: string) =>
  ({
    id,
    source: createYouTubeSource({ name: 'Video', videoId: 'dQw4w9WgXcQ' }),
  }) as unknown as PlayableItem;
const track = (id: string) =>
  ({ id, source: { mimeType: 'audio/mpeg' } }) as unknown as PlayableItem;

const session = (
  items: readonly PlayableItem[],
  currentIndex: number,
): PlaylistPlaybackSession =>
  ({ currentIndex, queue: { items } }) as unknown as PlaylistPlaybackSession;

type Props = Omit<
  Parameters<typeof useMinimizedYouTube>[0],
  'onOpenFullPlayer'
>;

const NOTHING: Props = {
  activePlayableItem: null,
  activePlaylistSession: null,
  isFullPlayerOpen: false,
  playbackState: 'none',
};

const renderPlayer = (props: Partial<Props> = {}) => {
  let opened = 0;
  let current: Props = { ...NOTHING, ...props };
  const { rerender, result } = renderHook(
    (hookProps: Props) =>
      useMinimizedYouTube({
        ...hookProps,
        onOpenFullPlayer: () => {
          opened += 1;
        },
      }),
    { initialProps: current },
  );

  return {
    opened: () => opened,
    result,
    update: (changes: Partial<Props>) => {
      current = { ...current, ...changes };
      rerender(current);
    },
  };
};

const isWanted = () => getFloatingVideoState().isWanted;

describe('useMinimizedYouTube', () => {
  afterEach(() => {
    cleanup();
    resetFloatingVideoStore();
  });

  it('opens the playback screen for a video the person starts', () => {
    const player = renderPlayer();

    player.update({ activePlayableItem: video('a') });

    assert.equal(player.opened(), 1);
    assert.equal(isWanted(), true);
  });

  it('keeps a playing video wanted when minimized, and not a paused one', () => {
    const player = renderPlayer({ activePlayableItem: video('a') });

    player.update({ isFullPlayerOpen: true, playbackState: 'playing' });
    player.update({ isFullPlayerOpen: false });
    assert.equal(isWanted(), true);

    // Paused in the small player it stays.
    player.update({ playbackState: 'paused' });
    assert.equal(isWanted(), true);

    player.update({ isFullPlayerOpen: true });
    player.update({ isFullPlayerOpen: false });
    assert.equal(isWanted(), false);
  });

  it('keeps a video that still loads when it is minimized', () => {
    const player = renderPlayer({ activePlayableItem: video('a') });

    player.update({ isFullPlayerOpen: true, playbackState: 'buffering' });
    player.update({ isFullPlayerOpen: false });

    assert.equal(isWanted(), true);
  });

  it('ignores a pause that something open over the player causes', () => {
    const player = renderPlayer({
      activePlayableItem: video('a'),
      isFullPlayerOpen: true,
      playbackState: 'playing',
    });
    let close = () => undefined as void;

    act(() => {
      close = openVideoSurface({ kind: 'sheet' });
    });
    player.update({ playbackState: 'paused' });
    assert.equal(isWanted(), true);
    player.update({ playbackState: 'playing' });
    act(() => close());
    assert.equal(isWanted(), true);
  });

  it("keeps a queue's next video small, and lets go for another track", () => {
    const items = [video('a'), video('b'), track('c'), video('d')];
    const player = renderPlayer({
      activePlayableItem: items[0],
      activePlaylistSession: session(items, 0),
      playbackState: 'playing',
    });

    assert.equal(player.opened(), 1);

    // The session moves on before the item does.
    player.update({ activePlaylistSession: session(items, 1) });
    player.update({ activePlayableItem: items[1] });
    assert.equal(player.opened(), 1);
    assert.equal(isWanted(), true);

    player.update({
      activePlayableItem: items[2],
      activePlaylistSession: session(items, 2),
    });
    assert.equal(isWanted(), false);

    player.update({
      activePlayableItem: items[3],
      activePlaylistSession: session(items, 3),
    });
    assert.equal(player.opened(), 1);
    assert.equal(isWanted(), true);
  });

  it('opens the playback screen for a new queue, also set before its item', () => {
    const items = [video('a'), video('b')];
    const next = [video('c'), video('d')];
    const player = renderPlayer({
      activePlayableItem: items[0],
      activePlaylistSession: session(items, 0),
    });

    player.update({ activePlaylistSession: session(next, 0) });
    player.update({ activePlayableItem: next[0] });

    assert.equal(player.opened(), 2);
  });
});
