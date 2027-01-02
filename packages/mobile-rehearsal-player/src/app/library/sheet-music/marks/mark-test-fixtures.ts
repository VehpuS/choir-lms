import type {
  CommentMark,
  LineMark,
  StrokeMark,
  SymbolMark,
  TextMark,
} from '@org/audio-library-models';

import { markInks } from '../../../utils/theme';

const MARKED_AT = '2027-01-02T00:00:00.000Z';

export const buildStrokeMark = (
  overrides: Partial<StrokeMark> = {},
): StrokeMark => ({
  id: 'mark-stroke',
  anchor: { kind: 'staff', partId: 'P2', staff: 0 },
  color: markInks.pen.red,
  createdAt: MARKED_AT,
  kind: 'pen',
  points: [
    [1, 0],
    [1.5, 2],
  ],
  width: 3,
  ...overrides,
});

export const buildTextMark = (overrides: Partial<TextMark> = {}): TextMark => ({
  id: 'mark-text',
  anchor: { kind: 'page', page: 1 },
  at: [0.25, 0.5],
  color: markInks.pen.blue,
  createdAt: MARKED_AT,
  kind: 'text',
  size: 15,
  text: 'breathe',
  ...overrides,
});

export const buildCommentMark = (
  overrides: Partial<CommentMark> = {},
): CommentMark => ({
  id: 'mark-comment',
  anchor: { kind: 'page', page: 0 },
  at: [0.5, 0.1],
  color: markInks.pen.black,
  createdAt: MARKED_AT,
  kind: 'comment',
  text: 'Keep the vowel tall',
  ...overrides,
});

export const buildLineMark = (overrides: Partial<LineMark> = {}): LineMark => ({
  id: 'mark-line',
  anchor: { kind: 'staff', partId: 'P1', staff: 0 },
  color: markInks.pen.green,
  createdAt: MARKED_AT,
  kind: 'line',
  points: [
    [1, 6],
    [2.5, 6],
  ],
  shape: 'line',
  width: 3,
  ...overrides,
});

export const buildSymbolMark = (
  overrides: Partial<SymbolMark> = {},
): SymbolMark => ({
  id: 'mark-symbol',
  anchor: { kind: 'staff', partId: 'P1', staff: 0 },
  at: [1.9, -1.5],
  color: markInks.pen.red,
  createdAt: MARKED_AT,
  kind: 'symbol',
  size: 18,
  symbol: 'breath',
  ...overrides,
});
