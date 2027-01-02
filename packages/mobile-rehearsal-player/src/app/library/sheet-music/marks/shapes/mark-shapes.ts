import {
  createSheetMusicMarkId,
  type LineMark,
  type MarkAnchor,
  type MarkLineShape,
  type MarkPoint,
  type MarkStyleKey,
  type SymbolMark,
} from '@org/audio-library-models';

import type { MarkShape, MarksTool } from '../marks-tools';

export const MARK_SHAPES: readonly { label: string; shape: MarkShape }[] = [
  { label: 'Straight line', shape: 'line' },
  { label: 'Crescendo hairpin', shape: 'crescendo' },
  { label: 'Diminuendo hairpin', shape: 'diminuendo' },
  { label: 'Breath mark', shape: 'breath' },
  { label: 'Accent', shape: 'accent' },
];

/** The styles that share one color: what the `Lines and symbols` tool makes. */
export const SHAPE_STYLE_KEYS = [
  'line',
  'hairpin',
  'symbol',
] as const satisfies readonly MarkStyleKey[];

export const isMarkShape = (value: unknown): value is MarkShape =>
  MARK_SHAPES.some(({ shape }) => shape === value);

/** A shape drawn from end to end; the others are put down with a tap. */
export const isLineShape = (shape: MarkShape): shape is MarkLineShape =>
  shape !== 'breath' && shape !== 'accent';

const shapeStyleKey = (shape: MarkShape): MarkStyleKey => {
  if (!isLineShape(shape)) {
    return 'symbol';
  }

  return shape === 'line' ? 'line' : 'hairpin';
};

/** The remembered color and size a tool draws with. */
export const toolStyleKey = (
  tool: MarksTool,
  shape: MarkShape,
): MarkStyleKey | undefined => {
  if (tool === 'select' || tool === 'eraser') {
    return undefined;
  }

  return tool === 'shape' ? shapeStyleKey(shape) : tool;
};

type NewShape = {
  anchor: MarkAnchor;
  color: string;
  shape: MarkShape;
  size: number;
};

const ownOf = ({ anchor, color }: NewShape) => ({
  anchor,
  color,
  createdAt: new Date().toISOString(),
  id: createSheetMusicMarkId(),
});

export const createLineMark = (
  options: NewShape & { points: MarkPoint[]; shape: MarkLineShape },
): LineMark => ({
  ...ownOf(options),
  kind: 'line',
  points: options.points,
  shape: options.shape,
  width: options.size,
});

export const createSymbolMark = (
  options: NewShape & { at: MarkPoint; shape: SymbolMark['symbol'] },
): SymbolMark => ({
  ...ownOf(options),
  at: options.at,
  kind: 'symbol',
  size: options.size,
  symbol: options.shape,
});
