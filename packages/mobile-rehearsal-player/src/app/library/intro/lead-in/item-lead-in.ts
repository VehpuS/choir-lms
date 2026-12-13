import {
  resolvePlayableItemIntro,
  shouldPlayIntro,
  type IntroLookup,
  type ItemStartKind,
  type PlayableItem,
} from '@org/audio-library-models';
import { planLeadIn, type LeadInPlan } from '@org/audio-mixing';

import { isLoopPreviewItem } from '../../playback/utils/loop-preview-item';

/**
 * What an item start does about its intro (track-lead-in 3.2, Decisions 2
 * and 7): whether a lead-in plays, and where the track starts. The start
 * point (trim) applies only when the intro plays; a loop's own start is its
 * start point.
 */

export type ItemLeadIn = {
  /** Null when the intro has nothing to sound (only a start point). */
  plan: LeadInPlan | null;
  /** Where the track starts, in seconds of its audio. */
  startSeconds: number;
};

const MS_PER_SECOND = 1_000;

export const resolveItemLeadIn = (input: {
  item: PlayableItem;
  kind: ItemStartKind;
  playIntros: boolean;
  lookup: IntroLookup;
  speedMultiplier: number;
  pitchSemitones: number;
}): ItemLeadIn | null => {
  const { item, kind, lookup, playIntros } = input;
  const intro = resolvePlayableItemIntro(item, lookup);

  if (
    !shouldPlayIntro({
      kind,
      intro,
      playIntros,
      isLoopPreview: isLoopPreviewItem(item),
    })
  ) {
    return null;
  }

  const plan = planLeadIn({
    intro,
    speedMultiplier: input.speedMultiplier,
    pitchSemitones: input.pitchSemitones,
    entryTrackMs:
      item.kind === 'loop'
        ? item.range.startMs
        : (intro?.trimStartMs ?? item.range.startMs),
  });
  const startSeconds = plan.trackOffsetMs / MS_PER_SECOND;

  return {
    plan: plan.totalMs > 0 || plan.tone ? plan : null,
    startSeconds,
  };
};
