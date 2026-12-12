import { planLeadIn } from '@org/audio-mixing';

import { introFromDraft, type IntroDraft } from './model';

const formatOneDecimal = (value: number) => {
  return Number.isInteger(value) ? `${value}` : value.toFixed(1);
};

const plural = (count: number, one: string, many: string) => {
  return `${count} ${count === 1 ? one : many}`;
};

/**
 * The line under the lead-in choice that states its result, such as
 * "8 clicks at 139 BPM, about 3.5 s before the music"; `null` when off.
 */
export const describeIntroLeadIn = (draft: IntroDraft): string | null => {
  if (draft.mode === 'off') {
    return null;
  }

  if (draft.mode === 'silent') {
    return `${formatOneDecimal(draft.silentSeconds)} s of silence before the music`;
  }

  if (!draft.tempo) {
    return 'Set the tempo below to time the count.';
  }

  const plan = planLeadIn({ intro: introFromDraft(draft) });
  const seconds = Math.round(plan.totalMs / 100) / 10;

  return `${plural(plan.beats.length, 'click', 'clicks')} at ${formatOneDecimal(draft.tempo.bpm)} BPM, about ${formatOneDecimal(seconds)} s before the music`;
};
