import type { PixelPoint } from '../placing/marks-map';
import type { MarksKeyEvent } from './marks-dom-types';

export type MarksKeyAction =
  | { by: PixelPoint; kind: 'nudge' }
  | { kind: 'deselect' | 'redo' | 'remove' | 'undo' };

const NUDGE_PX = 2;
const BIG_NUDGE_PX = 10;
const DIRECTIONS: Record<string, PixelPoint> = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
};

/** What a key does while annotating; a selected mark takes the arrows. */
export const marksKeyAction = (
  event: Pick<MarksKeyEvent, 'ctrlKey' | 'key' | 'metaKey' | 'shiftKey'>,
  hasSelection: boolean,
): MarksKeyAction | undefined => {
  if (event.ctrlKey || event.metaKey) {
    if (event.key.toLowerCase() === 'z') {
      return { kind: event.shiftKey ? 'redo' : 'undo' };
    }

    return event.key.toLowerCase() === 'y' ? { kind: 'redo' } : undefined;
  }

  if (!hasSelection) {
    return undefined;
  }

  if (event.key === 'Delete' || event.key === 'Backspace') {
    return { kind: 'remove' };
  }

  if (event.key === 'Escape') {
    return { kind: 'deselect' };
  }

  const direction = DIRECTIONS[event.key];
  const reach = event.shiftKey ? BIG_NUDGE_PX : NUDGE_PX;

  return direction
    ? { by: { x: direction.x * reach, y: direction.y * reach }, kind: 'nudge' }
    : undefined;
};
