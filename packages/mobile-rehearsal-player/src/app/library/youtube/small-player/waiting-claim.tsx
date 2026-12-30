import { useYouTubeSlot } from '../player/use-youtube-slot';
import { YOUTUBE_CLAIM_PRIORITY } from '../player/youtube-player-placement';

/** Holds the player while there is no room: the video waits, paused. */
export const WaitingClaim = ({
  priority = YOUTUBE_CLAIM_PRIORITY.overlay,
}: {
  priority?: number;
}) => {
  useYouTubeSlot({ isActive: true, isWaiting: true, priority });

  return null;
};
