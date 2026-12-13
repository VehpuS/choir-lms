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
