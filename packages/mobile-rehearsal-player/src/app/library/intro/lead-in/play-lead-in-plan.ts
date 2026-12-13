import type { LeadInPlan } from '@org/audio-mixing';

import { setActiveLeadIn } from './active-lead-in';
import type { LeadInPlayback, LeadInRequest } from './lead-in-player';

/**
 * Hands a loaded track, at its start point, to the lead-in player
 * (track-lead-in 3.2 and 5.1): an item start and a punch pre-roll both start
 * this way. The track plays at once when there is nothing to sound, no
 * lead-in player, or the lead-in was skipped before it began.
 */

export type LeadInTrackPlayer = {
  play: () => Promise<unknown>;
  pause: () => Promise<unknown>;
};

export type GetLeadInPlayer = () => {
  play: (request: LeadInRequest) => Promise<LeadInPlayback>;
} | null;

/** `lead-in` with the music's entry in wall-clock ms, or `plain`. */
export type LeadInPlanStart =
  | { kind: 'lead-in'; entryAtMs: number }
  | { kind: 'plain' };

export const playLeadInPlan = async (input: {
  plan: LeadInPlan | null;
  /** Where the track starts, in seconds of its audio; it is already there. */
  startSeconds: number;
  rate: number;
  player: LeadInTrackPlayer;
  /** From `claimLeadInStart`, before anything was awaited. */
  claim: number;
  getLeadInPlayer: GetLeadInPlayer;
}): Promise<LeadInPlanStart> => {
  const { plan, player } = input;
  const leadInPlayer = plan ? input.getLeadInPlayer() : null;

  if (!plan || !leadInPlayer) {
    await player.play();
    return { kind: 'plain' };
  }

  // A restart arrives playing; the lead-in starts the track on the beat.
  await player.pause();

  const playback = await leadInPlayer.play({
    plan,
    trackOffsetSeconds: input.startSeconds,
    rate: input.rate,
  });

  if (!playback.timing) {
    await player.play();
    return { kind: 'plain' };
  }

  return setActiveLeadIn(
    {
      plan,
      ...playback.timing,
      startSeconds: input.startSeconds,
      playback,
    },
    input.claim,
  )
    ? { kind: 'lead-in', entryAtMs: playback.timing.entryAtMs }
    : { kind: 'plain' };
};
