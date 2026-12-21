import type { PlayableItem } from '@org/audio-library-models';

import { getActiveLeadIn } from '../../../intro/lead-in/active-lead-in';
import type { SavedTrackPlaybackRuntimeCommands } from './runtime-commands';
import {
  type SavedTrackPlaybackControllerOptions,
  trackPlayerState,
} from './shared';
import { resolveRestartPointSeconds } from './restart-point';
import { armStartFromBeginning } from './start-from-beginning-arm';

export type BackToStart = (playableItem: PlayableItem) => Promise<void>;

/**
 * Back to the item's start (track-lead-in Decision 2 and 7.1), for `Back to
 * start` and for Previous back to the same item. While it plays, or counts
 * in, it starts again with its intro. Paused, it moves to its start point
 * (the intro's trim when the intro will play), and the
 * next `Play` counts as a start, so the intro plays then.
 */
export const createBackToStart =
  (
    options: Pick<SavedTrackPlaybackControllerOptions, 'playbackState'>,
    runtimeCommands: Pick<
      SavedTrackPlaybackRuntimeCommands,
      'restartFromBeginning' | 'seekActivePlayableItemTo'
    >,
    resolveStartSeconds: (
      playableItem: PlayableItem,
    ) => Promise<number> = resolveRestartPointSeconds,
  ): BackToStart =>
  async (playableItem) => {
    if (
      options.playbackState === trackPlayerState.Playing ||
      getActiveLeadIn()
    ) {
      await runtimeCommands.restartFromBeginning(playableItem, 'restart');
      return;
    }

    await runtimeCommands.seekActivePlayableItemTo(
      playableItem,
      await resolveStartSeconds(playableItem),
    );
    armStartFromBeginning(playableItem);
  };
