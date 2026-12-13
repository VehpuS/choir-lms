import type { LeadInPlan } from './lead-in-plan.ts';

/**
 * The `Intro` sheet's start point preview (track-lead-in 4.3, design
 * Decision 7): the last bar of the count into the music, so the start point
 * can be heard against the count without sitting through all of it.
 */

/** A silence is previewed with this much of its end. */
export const PREVIEW_SILENCE_MS = 1_000;

/** Where the preview starts, in ms from the start of the lead-in. */
const previewCutMs = (plan: LeadInPlan) => {
  const lastBeat = plan.beats.at(-1);

  if (lastBeat) {
    const firstOfLastBar = plan.beats.find(({ bar }) => bar === lastBeat.bar);

    return firstOfLastBar?.atMs ?? 0;
  }

  return plan.tone ? 0 : Math.max(0, plan.totalMs - PREVIEW_SILENCE_MS);
};

/**
 * Keeps the end of a lead-in: a count's last bar, with its bar numbers as
 * they were, or the last second of a silence. A starting tone keeps sounding
 * where it reaches into what is kept, and is dropped where it ends before. It
 * never cuts into track audio that plays under the lead-in.
 */
export const lastBarOfLeadIn = (plan: LeadInPlan): LeadInPlan => {
  const cutMs = Math.min(previewCutMs(plan), plan.trackStartMs);

  if (cutMs <= 0) {
    return plan;
  }

  const { tone } = plan;

  return {
    ...plan,
    totalMs: plan.totalMs - cutMs,
    trackStartMs: plan.trackStartMs - cutMs,
    beats: plan.beats
      .filter(({ atMs }) => atMs >= cutMs)
      .map((beat) => ({ ...beat, atMs: beat.atMs - cutMs })),
    tone:
      tone && tone.endMs > cutMs
        ? {
            ...tone,
            startMs: Math.max(0, tone.startMs - cutMs),
            fadeStartMs: Math.max(0, tone.fadeStartMs - cutMs),
            endMs: tone.endMs - cutMs,
          }
        : null,
  };
};
