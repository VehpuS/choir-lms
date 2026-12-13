import type { LeadInPlan } from '@org/audio-mixing';

import type { LeadInPlayback } from './lead-in-player';

/**
 * The lead-in playing now, if any (track-lead-in 3.2): `Skip` reaches it, a
 * pause, seek or new load stops it, and the on-screen count (3.3) follows
 * it. One at a time, since one track plays at a time.
 */

export type ActiveLeadIn = {
  plan: LeadInPlan;
  /** When the lead-in started and when the music comes in, wall-clock ms. */
  startedAtMs: number;
  entryAtMs: number;
  /** The start point, where the track is left if the lead-in is stopped. */
  startSeconds: number;
};

type Entry = ActiveLeadIn & { playback: LeadInPlayback };

let active: Entry | null = null;
// Bumped by every cancel, so a lead-in that was still starting when its item
// was paused, sought or replaced is stopped as soon as it arrives.
let generation = 0;
const listeners = new Set<() => void>();

const notify = () => {
  listeners.forEach((listener) => {
    listener();
  });
};

export const getActiveLeadIn = (): ActiveLeadIn | null => active;

export const subscribeActiveLeadIn = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

/** Taken before a lead-in starts; `setActiveLeadIn` checks it still holds. */
export const claimLeadInStart = () => generation;

/** True while nothing has paused, sought or replaced the item since `claim`. */
export const isLeadInClaimCurrent = (claim: number) => claim === generation;

/**
 * Holds `playback` as the active lead-in until its outcome settles. With a
 * `claim` from before a cancel, the lead-in is stopped instead (false).
 */
export const setActiveLeadIn = (entry: Entry, claim = generation) => {
  if (claim !== generation) {
    entry.playback.cancel();
    return false;
  }

  active?.playback.cancel();
  active = entry;
  notify();

  void entry.playback.outcome.then(() => {
    if (active === entry) {
      active = null;
      notify();
    }
  });

  return true;
};

/** `Skip`: the track starts from its start point now. */
export const skipActiveLeadIn = () => {
  active?.playback.skip();
};

/** The item is paused, sought or replaced: the lead-in stops, silently. */
export const cancelActiveLeadIn = () => {
  generation += 1;

  if (!active) {
    return;
  }

  const cancelled = active;

  active = null;
  cancelled.playback.cancel();
  notify();
};
