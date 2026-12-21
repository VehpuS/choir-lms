import type { PlayableItem } from '@org/audio-library-models';

import { claimLeadInStart } from '../../../intro/lead-in/active-lead-in';
import { getIntroPreferences } from '../../../intro/intro-preferences';
import { getIntroLookup } from '../../../intro/lead-in/intro-lookup-store';
import {
  resolveItemLeadIn,
  type ItemLeadIn,
} from '../../../intro/lead-in/item-lead-in';
import {
  getLeadInPlayer,
  prepareLeadInFile,
  readyLeadInFile,
} from '../../../intro/lead-in/lead-in-player-instance';
import { playLeadInPlan } from '../../../intro/lead-in/play-lead-in-plan';
import { getPlaybackShapingSession } from '../../shaping';
import { getSavedTrackPlayer } from '../saved-track-player-interop';

/**
 * A queue advance with the app in the background, into an item with an intro
 * (track-lead-in 7.3). The advance has to start sound at once, so the
 * lead-in's file is rendered ahead, while the item before plays, and the
 * advance plays it only when it is ready; otherwise the item starts plainly,
 * as before.
 */

type BackgroundLeadIn = ItemLeadIn & {
  plan: NonNullable<ItemLeadIn['plan']>;
};

const shaping = () => getPlaybackShapingSession().getState().effective;

const leadInFor = (item: PlayableItem): BackgroundLeadIn | null => {
  const leadIn = resolveItemLeadIn({
    item,
    kind: 'queue-advance',
    playIntros: getIntroPreferences().playIntros,
    lookup: getIntroLookup(),
    ...shaping(),
  });

  return leadIn?.plan ? { ...leadIn, plan: leadIn.plan } : null;
};

/** Renders the next item's lead-in file while the current item plays. */
export const prepareBackgroundLeadIn = (item: PlayableItem | null) => {
  const leadIn = item ? leadInFor(item) : null;

  if (leadIn) {
    prepareLeadInFile(leadIn.plan);
  }
};

/** The item's lead-in when its file is ready now, or null to start plainly. */
export const readyBackgroundLeadIn = (
  item: PlayableItem,
): BackgroundLeadIn | null => {
  const leadIn = leadInFor(item);

  return leadIn && readyLeadInFile(leadIn.plan) !== null ? leadIn : null;
};

/**
 * Starts the lead-in on the element the advance just pointed at the item,
 * paused. If it cannot play after all, the item starts from its start point.
 */
export const startBackgroundLeadIn = async (leadIn: BackgroundLeadIn) => {
  const player = getSavedTrackPlayer();
  const started = await playLeadInPlan({
    plan: leadIn.plan,
    startSeconds: leadIn.startSeconds,
    rate: shaping().speedMultiplier,
    player,
    claim: claimLeadInStart(),
    getLeadInPlayer,
  });

  if (started.kind === 'plain' && leadIn.startSeconds > 0) {
    await player.seekTo(leadIn.startSeconds);
  }
};
