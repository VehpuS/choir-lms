import type { ItemStartKind, PlayableItem } from '@org/audio-library-models';

import {
  cancelActiveLeadIn,
  getActiveLeadIn,
  skipActiveLeadIn,
} from '../../../intro/lead-in/active-lead-in';
import { startItemFromBeginning, type ItemStartPlayer } from './lead-in-start';
import { leadInStartDependencies } from './lead-in-start-dependencies';

/**
 * Where playback meets the lead-in (track-lead-in 3.2): a freshly loaded
 * item starts, a pause stops a lead-in, and Play during one starts the item.
 */

/** Loads an item and starts it as `startKind` says (default: as loaded). */
export type LoadPlayableItem = (
  playableItem: PlayableItem,
  startKind?: ItemStartKind,
) => Promise<boolean>;

/** Starts or positions a freshly loaded item, with its lead-in if any. */
export const startLoadedItem = async (
  item: PlayableItem,
  player: ItemStartPlayer,
  options: {
    initialPositionSeconds?: number;
    shouldPlay?: boolean;
    startKind?: ItemStartKind;
  } = {},
) => {
  const positionSeconds =
    options.initialPositionSeconds ?? item.range.startMs / 1000;
  const shouldPlay = options.shouldPlay ?? true;
  // Without a kind, a load from the item's start is a start, any other not.
  const startKind =
    options.startKind ??
    (options.initialPositionSeconds === undefined ? 'start' : null);

  if (shouldPlay && startKind) {
    await startItemFromBeginning(
      {
        item,
        kind: startKind,
        player,
        plainStartSeconds: positionSeconds,
        currentSeconds: 0,
      },
      leadInStartDependencies,
    );
    return;
  }

  if (positionSeconds > 0) {
    await player.seekTo(positionSeconds);
  }

  if (shouldPlay) {
    await player.play();
  }
};

/**
 * Pauses; a pause during the lead-in stops it and leaves the track at its
 * start point (a Chromium early start may be playing ahead of it).
 */
export const pauseStoppingLeadIn = async (player: ItemStartPlayer) => {
  const leadIn = getActiveLeadIn();

  cancelActiveLeadIn();
  await player.pause();

  if (leadIn) {
    await player.seekTo(leadIn.startSeconds);
  }
};

/** Play during the lead-in starts the item now, as `Skip intro` does. */
export const skipLeadInIfActive = () => {
  if (!getActiveLeadIn()) {
    return false;
  }

  skipActiveLeadIn();
  return true;
};
