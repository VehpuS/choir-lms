import type { ScorePart } from '@org/audio-library-models';

import { sanitizeName } from '../../recording/export/recording-export-model';
import type { CopyFormat } from './create-marked-copy';

export const SAVE_COPY_LABEL = 'Save a copy with marks';

/** What the sheet is doing. */
export type MarkedCopyState =
  | { kind: 'opening' }
  /** The pages could not be read at all. */
  | { kind: 'unavailable' }
  | { kind: 'choosing'; problem?: string }
  | { done: number; kind: 'making'; total: number }
  /** Made, and waiting for the press that the share sheet asks for. */
  | { blob: Blob; kind: 'made' };

export const COPY_FAILED =
  'The copy could not be made, and nothing was saved. Try the picture of one page, or try again.';
export const PREVIEW_FAILED =
  'The page could not be drawn, so a copy may not work either.';
export const COPY_UNAVAILABLE =
  'This sheet music could not be laid out on pages.';

const KNOWN_EXTENSION = /\.(pdf|musicxml|mxl|xml|midi?|png)$/i;
const UNNAMED = 'Sheet music';

export const markedCopyName = (title: string, format: CopyFormat): string => {
  const name = sanitizeName(title.replace(KNOWN_EXTENSION, ''));

  return `${name || UNNAMED} with marks.${format}`;
};

/** What the copy holds: a PDF's own pages, or the score laid out on paper. */
export const describeCopy = (
  score: {
    parts: readonly ScorePart[];
    resolved: { visible: readonly ScorePart[] };
  } | null,
): string => {
  const pages = !score
    ? 'Keeps the PDF’s own pages.'
    : score.resolved.visible.length < score.parts.length
      ? `Only the parts shown now: ${score.resolved.visible.map(({ name }) => name).join(', ')}.`
      : 'All parts, laid out on A4 pages.';

  return `${pages} Your score stays as it is.`;
};

export const describeComments = (format: CopyFormat, isPdf: boolean): string =>
  format === 'png'
    ? 'Numbered on the page, listed under it.'
    : isPdf
      ? 'Numbered on the pages, listed on a last page.'
      : 'Numbered on the score, listed after it.';

export const describeProgress = (done: number, total: number): string =>
  `Drawing page ${Math.min(done + 1, total)} of ${total}`;
