import { useEffect, useState } from 'react';

import { useHasPracticePanelTool } from '../../../library/practice-tools/use-practice-panel';
import { useMinimizedYouTube } from '../../../library/youtube/small-player/use-minimized-youtube';

export type PlaybackSurfaceKey = 'now-playing' | 'queue' | 'shaping';

type ShellPlaybackSurfaceOptions = Pick<
  Parameters<typeof useMinimizedYouTube>[0],
  'activePlayableItem' | 'activePlaylistSession' | 'playbackState'
> & {
  /** Nothing plays, so there is no playback screen to show. */
  isIdle: boolean;
  isWideShort: boolean;
  onTogglePlayback: () => void;
};

/**
 * Which playback surface is open over the shell. A YouTube video plays only
 * where its player can be seen: the playback screen opens for it
 * (external-music-sources Decision 5), and minimized it stays in a small
 * player (youtube-small-player).
 */
export const useShellPlaybackSurface = ({
  isIdle,
  isWideShort,
  onTogglePlayback,
  ...playback
}: ShellPlaybackSurfaceOptions) => {
  const [surface, setSurface] = useState<PlaybackSurfaceKey | null>(null);
  const hasPanelTool = useHasPracticePanelTool();

  useEffect(() => {
    if (isIdle) {
      setSurface(null);
    }
  }, [isIdle]);

  const openNowPlaying = () => {
    setSurface('now-playing');
  };
  // On its side the playback view shows the video beside every tab.
  const isFullPlayerOpen =
    surface === 'now-playing' || (isWideShort && surface !== null);
  const { openIfUnavailable } = useMinimizedYouTube({
    ...playback,
    isFullPlayerOpen,
    onOpenFullPlayer: openNowPlaying,
  });

  return {
    /**
     * The playback screen shows the video, or the Now Playing pane does, whose
     * place the practice tools take when one of them is on.
     */
    hasOwnVideoSlot: isFullPlayerOpen || (isWideShort && !hasPanelTool),
    openNowPlaying,
    setSurface,
    surface,
    /** Play from the mini-player, the side pane or the chip. */
    togglePlaybackFromOutside: () => {
      openIfUnavailable();
      onTogglePlayback();
    },
  };
};
