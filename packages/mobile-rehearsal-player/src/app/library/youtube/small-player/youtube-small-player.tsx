import type { PlayableItem } from '@org/audio-library-models';
import type { ReactNode } from 'react';

export type YouTubeSmallPlayerProps = {
  item: PlayableItem | null;
  /** The playback screen or the side pane shows the video. */
  hasOwnSlot: boolean;
  onOpenFullPlayer: () => void;
};

/** Only the web app shows YouTube's player for now. */
export const YouTubeSmallPlayer: (
  props: YouTubeSmallPlayerProps,
) => ReactNode = () => null;
