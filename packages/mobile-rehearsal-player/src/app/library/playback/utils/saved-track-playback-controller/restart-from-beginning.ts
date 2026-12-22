import {
  hasDriveFile,
  type ItemStartKind,
  type PlayableItem,
} from '@org/audio-library-models';

import { getSavedTrackPlayer } from '../saved-track-player-interop';
import { startItemFromBeginning } from './lead-in-start';
import { leadInStartDependencies } from './lead-in-start-dependencies';

export type RestartFromBeginning = (
  playableItem: PlayableItem,
  kind: ItemStartKind,
) => Promise<void>;

/**
 * Previous back to the loaded item's start (track-lead-in Decision 2): from
 * its beginning, with its intro when this start plays one.
 */
export const createRestartFromBeginning =
  (
    seekActivePlayableItemTo: (
      playableItem: PlayableItem,
      positionSeconds: number,
    ) => Promise<void>,
  ) =>
  async (playableItem: PlayableItem, kind: ItemStartKind): Promise<void> => {
    const startSeconds = playableItem.range.startMs / 1000;

    // Resets a finished queue and stops any lead-in before the new start.
    await seekActivePlayableItemTo(playableItem, startSeconds);

    // A composite or a YouTube video plays on its own engine, already at the start.
    if (!hasDriveFile(playableItem.source)) {
      await getSavedTrackPlayer().play();
      return;
    }

    await startItemFromBeginning(
      {
        item: playableItem,
        kind,
        player: getSavedTrackPlayer(),
        plainStartSeconds: startSeconds,
        currentSeconds: startSeconds,
      },
      leadInStartDependencies,
    );
  };
