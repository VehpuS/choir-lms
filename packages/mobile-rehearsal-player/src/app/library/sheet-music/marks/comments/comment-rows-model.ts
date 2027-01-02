import {
  scorePartKey,
  type CommentMark,
  type ScoreBars,
  type ScorePart,
} from '@org/audio-library-models';
import { clamp, sortBy } from 'es-toolkit';

/** The drawn score, as far as naming a place in it goes. */
export type CommentedScore = {
  bars: Pick<ScoreBars, 'barCount' | 'barLabels'>;
  parts: readonly ScorePart[];
  resolved: { visible: readonly ScorePart[] };
};

export type CommentRow = {
  color: string;
  /** Where it is, such as `Bar 12 · Alto` or `Page 3`. */
  detail: string;
  /** Its part's chip, while the part is not shown. */
  hiddenPartKey?: string;
  id: string;
  /** 0-based, on a PDF. */
  page?: number;
  text: string;
};

type PlacedRow = CommentRow & { order: readonly [number, number] };

const placeOnPage = (
  { at, color, id, text }: CommentMark,
  page: number,
): PlacedRow => ({
  color,
  detail: `Page ${page + 1}`,
  id,
  order: [page, at[1]],
  page,
  text,
});

const placeInScore = (
  { at, color, id, text }: CommentMark,
  partId: string,
  { bars, parts, resolved }: CommentedScore,
): PlacedRow => {
  // Left of the first bar are the clef and the names; they belong to it.
  const bar = clamp(Math.floor(at[0]), 1, Math.max(1, bars.barCount));
  const place = parts.findIndex((part) => part.id === partId);
  const part = parts[place];
  const isHidden =
    part !== undefined &&
    !resolved.visible.some(({ id: shown }) => shown === partId);

  return {
    color,
    detail: [
      `Bar ${bars.barLabels[bar - 1] ?? bar}`,
      ...(part ? [part.name] : []),
      ...(isHidden ? ['hidden now'] : []),
    ].join(' · '),
    ...(isHidden ? { hiddenPartKey: scorePartKey(part) } : {}),
    id,
    order: [bar, place],
    text,
  };
};

/**
 * All comments in the order they come: on a score by bar and then from the top
 * staff down, on a PDF by page and then down the page. A comment on a staff
 * waits for the score that names its place.
 */
export const buildCommentRows = (
  comments: readonly CommentMark[],
  score: CommentedScore | null,
): CommentRow[] => {
  const rows = comments.flatMap((comment) => {
    if (comment.anchor.kind === 'page') {
      return [placeOnPage(comment, comment.anchor.page)];
    }

    return score ? [placeInScore(comment, comment.anchor.partId, score)] : [];
  });

  return sortBy(rows, [({ order }) => order[0], ({ order }) => order[1]]).map(
    ({ order: _order, ...row }) => row,
  );
};
