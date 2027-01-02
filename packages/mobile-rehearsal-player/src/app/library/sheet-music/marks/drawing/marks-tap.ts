import { markAt } from '../placing/mark-geometry';
import type { PixelPoint } from '../placing/marks-map';
import { createSymbolMark, isLineShape } from '../shapes/mark-shapes';
import { withTap } from './finish-press';
import type { MarksPressContext } from './marks-press';
import type { MarksSurfaceEvents } from './marks-surface-types';

/**
 * A tap that no press took: it selects a mark, puts a symbol down or asks for
 * words. `isAdding` keeps what was selected before.
 */
export const tapMarks = (
  context: MarksPressContext,
  spot: PixelPoint,
  isAdding: boolean,
  events: MarksSurfaceEvents,
): void => {
  const { map, measure, state } = context;

  if (state.tool === 'select') {
    const mark = markAt(state.marks, spot, map, measure);

    events.onSelect(isAdding ? withTap(context, spot) : mark ? [mark.id] : []);

    return;
  }

  const anchor = map.anchorAt(spot);
  const at = anchor && map.toPoint(anchor, map.keepWithin(anchor, spot));

  if (!anchor || !at) {
    return;
  }

  if (state.tool === 'text' || state.tool === 'comment') {
    events.onPlace(state.tool, { anchor, at });
  } else if (state.tool === 'shape' && !isLineShape(state.shape)) {
    const { color, shape, size } = state;

    events.onAdd(createSymbolMark({ anchor, at, color, shape, size }));
  }
};
