import type { PlayableItem } from '@org/audio-library-models';

/**
 * `Back to start` while paused (track-lead-in 7.1): the item moves to its
 * start point, and the next `Play` of that item counts as a start, so its
 * intro plays. A seek, scrub or load in between takes the mark off.
 */

let armedItemId: string | null = null;

export const armStartFromBeginning = (playableItem: PlayableItem) => {
  armedItemId = playableItem.id;
};

export const disarmStartFromBeginning = () => {
  armedItemId = null;
};

/** Whether this resume of the item is a start; the mark is used up either way. */
export const takeArmedStart = (playableItem: PlayableItem): boolean => {
  const isArmed = armedItemId === playableItem.id;

  armedItemId = null;
  return isArmed;
};
