import type {
  IntroLookup,
  ItemStartKind,
  PlayableItem,
} from '@org/audio-library-models';

import {
  claimLeadInStart,
  setActiveLeadIn,
} from '../../../intro/lead-in/active-lead-in';
import { resolveItemLeadIn } from '../../../intro/lead-in/item-lead-in';
import type {
  LeadInPlayback,
  LeadInRequest,
} from '../../../intro/lead-in/lead-in-player';

/**
 * Starts an item from its beginning, with its lead-in when this start plays
 * one (track-lead-in 3.2). The item is loaded; the track player is told
 * where to start, and either plays at once or is left for the lead-in to
 * start on the beat. A lead-in that is skipped before it starts (hidden
 * page, a context that won't run) starts the item as if it had none.
 */

export type ItemStartPlayer = {
  seekTo: (seconds: number) => Promise<unknown>;
  play: () => Promise<unknown>;
  pause: () => Promise<unknown>;
};

export type LeadInStartDependencies = {
  getIntroContext: () => { lookup: IntroLookup; playIntros: boolean };
  getShaping: () => { speedMultiplier: number; pitchSemitones: number };
  getLeadInPlayer: () => {
    play: (request: LeadInRequest) => Promise<LeadInPlayback>;
  } | null;
};

export type ItemStart = {
  item: PlayableItem;
  kind: ItemStartKind;
  player: ItemStartPlayer;
  /** Where the item starts without its intro. */
  plainStartSeconds: number;
  /** Where the player is now, when known; a seek to it is skipped. */
  currentSeconds?: number;
};

/** Resolves `lead-in` when a lead-in will start the item. */
export const startItemFromBeginning = async (
  start: ItemStart,
  dependencies: LeadInStartDependencies,
): Promise<'lead-in' | 'plain'> => {
  const { item, kind, player } = start;
  const claim = claimLeadInStart();
  const shaping = dependencies.getShaping();
  const leadIn = resolveItemLeadIn({
    item,
    kind,
    ...dependencies.getIntroContext(),
    ...shaping,
  });
  const startSeconds = leadIn?.startSeconds ?? start.plainStartSeconds;

  if (startSeconds !== start.currentSeconds) {
    await player.seekTo(startSeconds);
  }

  const leadInPlayer = leadIn?.plan ? dependencies.getLeadInPlayer() : null;

  if (!leadIn?.plan || !leadInPlayer) {
    await player.play();
    return 'plain';
  }

  // A restart arrives playing; the lead-in starts the track on the beat.
  await player.pause();

  const playback = await leadInPlayer.play({
    plan: leadIn.plan,
    trackOffsetSeconds: startSeconds,
    rate: shaping.speedMultiplier,
  });

  if (!playback.timing) {
    await player.play();
    return 'plain';
  }

  return setActiveLeadIn(
    {
      plan: leadIn.plan,
      ...playback.timing,
      startSeconds,
      playback,
    },
    claim,
  )
    ? 'lead-in'
    : 'plain';
};
