import type { PlayableItem } from '@org/audio-library-models';

import {
  type SavedTrackPlaybackControllerOptions,
  trackPlayerState,
} from './shared';
import { takeArmedStart } from './start-from-beginning-arm';

/**
 * Whether `Play` on the loaded item starts it from its beginning rather than
 * resuming (track-lead-in Decision 2 and 7.1): after it ended, after its queue
 * finished, or after `Back to start` while paused. Such a start plays the
 * intro; a plain resume does not.
 */
export const isResumeAStart = (
  options: Pick<
    SavedTrackPlaybackControllerOptions,
    'activePlaylistSessionRef' | 'playbackState'
  >,
  playableItem: PlayableItem,
): boolean => {
  // Always used up, so a mark never outlives this Play.
  const isArmed = takeArmedStart(playableItem);

  return (
    isArmed ||
    options.playbackState === trackPlayerState.Ended ||
    options.activePlaylistSessionRef.current?.hasCompleted === true
  );
};
