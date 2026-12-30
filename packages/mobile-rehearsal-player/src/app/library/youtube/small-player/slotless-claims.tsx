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

/**
 * Holds the player where it shows until its new slot is laid out. With no
 * claim for even a frame, the video would be put away and paused.
 */
export const PendingClaim = ({ priority }: { priority: number }) => {
  // The ref goes on nothing, so there is no place to move to yet.
  useYouTubeSlot({ isActive: true, priority });

  return null;
};
