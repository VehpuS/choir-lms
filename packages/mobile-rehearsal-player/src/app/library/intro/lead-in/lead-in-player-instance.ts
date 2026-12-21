import type { LeadInPlan } from '@org/audio-mixing';

import type { createLeadInPlayer } from './lead-in-player';

/**
 * Native has no Web Audio playback graph yet, so no lead-in plays there; the
 * web player is in `lead-in-player-instance.web.ts`.
 */
export const getLeadInPlayer = (): ReturnType<
  typeof createLeadInPlayer
> | null => {
  return null;
};

/** Native renders no lead-in files: a background start plays plainly. */
export const prepareLeadInFile = (_plan: LeadInPlan): void => undefined;

export const readyLeadInFile = (_plan: LeadInPlan): string | null => null;
