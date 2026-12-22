import {
  getSourceCapabilities,
  type PlayableItem,
} from '@org/audio-library-models';

import { resolveItemLeadIn } from '../../../intro/lead-in/item-lead-in';
import type { LeadInStartDependencies } from './lead-in-start';
import { leadInStartDependencies } from './lead-in-start-dependencies';

/**
 * Where a paused `Restart` waits (track-lead-in 7.1): the item's start point
 * when its next start plays the intro (a track's trim), else its own start.
 */
export const resolveRestartPointSeconds = async (
  item: PlayableItem,
  dependencies: Pick<
    LeadInStartDependencies,
    'getIntroContext' | 'getShaping'
  > = leadInStartDependencies,
): Promise<number> => {
  const plainSeconds = item.range.startMs / 1000;

  if (!getSourceCapabilities(item.source).intro.supported) {
    return plainSeconds;
  }

  const leadIn = resolveItemLeadIn({
    item,
    kind: 'restart',
    ...(await dependencies.getIntroContext()),
    ...dependencies.getShaping(),
  });

  return leadIn?.startSeconds ?? plainSeconds;
};
