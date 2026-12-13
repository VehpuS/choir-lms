import {
  resolvePlayableItemIntro,
  shouldPlayIntro,
  type IntroLookup,
  type ItemIntro,
  type ItemStartKind,
  type PlayableItem,
} from '@org/audio-library-models';
import {
  lastBarOfLeadIn,
  planLeadIn,
  type LeadInPlan,
} from '@org/audio-mixing';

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

  return toItemLeadIn(
    planLeadIn({
      intro,
      speedMultiplier: input.speedMultiplier,
      pitchSemitones: input.pitchSemitones,
      entryTrackMs: entryTrackMs(item, intro),
    }),
  );
};

/** A loop starts at its own start; a track at its intro's start point. */
const entryTrackMs = (item: PlayableItem, intro: ItemIntro | undefined) =>
  item.kind === 'loop'
    ? item.range.startMs
    : (intro?.trimStartMs ?? item.range.startMs);

const toItemLeadIn = (plan: LeadInPlan): ItemLeadIn => ({
  plan: plan.totalMs > 0 || plan.tone ? plan : null,
  startSeconds: plan.trackOffsetMs / MS_PER_SECOND,
});

/**
 * The `Intro` sheet's preview (4.3): `intro` as edited, played whatever
 * `Play intros` says, with only the last bar of its count.
 */
export const resolveIntroPreviewLeadIn = (input: {
  item: PlayableItem;
  intro: ItemIntro;
  speedMultiplier: number;
  pitchSemitones: number;
}): ItemLeadIn =>
  toItemLeadIn(
    lastBarOfLeadIn(
      planLeadIn({
        intro: input.intro,
        speedMultiplier: input.speedMultiplier,
        pitchSemitones: input.pitchSemitones,
        entryTrackMs: entryTrackMs(input.item, input.intro),
      }),
    ),
  );
