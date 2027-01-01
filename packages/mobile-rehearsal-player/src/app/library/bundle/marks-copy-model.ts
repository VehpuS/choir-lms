import {
  MAX_MARKS_PER_FILE,
  type SheetMusicMarkCounts,
} from '@org/audio-library-models';

import { pluralize } from './bundle-flow-model';
import type { MarksRestoreOutcome } from './restore-bundle-marks';

/** `4 drawn, 1 text, 1 comment`, leaving out the kinds there are none of. */
const listMarkKinds = ({ comments, drawn, texts }: SheetMusicMarkCounts) =>
  [
    drawn > 0 ? `${drawn} drawn` : null,
    texts > 0 ? pluralize(texts, 'text') : null,
    comments > 0 ? pluralize(comments, 'comment') : null,
  ]
    .filter(Boolean)
    .join(', ');

/** The share sheet's choice about marks; null when the folder's scores have none. */
export const describeShareMarksChoice = (
  counts: SheetMusicMarkCounts,
): { title: string; detail: string } | null =>
  counts.files > 0
    ? {
        title: 'Include my marks on sheet music',
        detail: `Marks on ${pluralize(counts.files, 'score')}: ${listMarkKinds(counts)}. Anyone with the file can read them.`,
      }
    : null;

/** A line for the finished sheet, only when not every mark made it. */
export const describeMarksOutcome = (
  outcome: MarksRestoreOutcome,
): string | null => {
  if (outcome.status === 'failed') {
    return 'The marks on sheet music couldn’t be saved on this device. Add the file again to retry.';
  }

  if (outcome.status === 'unsupported') {
    return 'This device can’t keep marks on sheet music yet. They stay in the file.';
  }

  return outcome.status === 'done' && outcome.leftOut > 0
    ? `${pluralize(outcome.leftOut, 'mark')} didn’t fit: a score holds up to ${MAX_MARKS_PER_FILE.toLocaleString('en')}.`
    : null;
};
