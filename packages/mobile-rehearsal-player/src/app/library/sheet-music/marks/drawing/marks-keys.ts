import { isEditableTarget } from '../../viewer/pdf-paging-input';
import { markBox, moveMark } from '../placing/mark-geometry';
import type { PixelPoint } from '../placing/marks-map';
import type { MarksKeyEvent } from './marks-dom-types';
import { selectedMarks, type MarksPressContext } from './marks-press';
import type { MarksSurfaceEvents } from './marks-surface-types';

export type MarksKeyAction =
  | { by: PixelPoint; kind: 'nudge' }
  | { kind: 'deselect' | 'redo' | 'remove' | 'selectAll' | 'undo' };

type PressedKey = Pick<
  MarksKeyEvent,
  'ctrlKey' | 'key' | 'metaKey' | 'shiftKey'
>;

const NUDGE_PX = 2;
const BIG_NUDGE_PX = 10;
const DIRECTIONS: Record<string, PixelPoint> = {
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
};

const commandAction = (
  { key, shiftKey }: PressedKey,
  isSelecting: boolean,
): MarksKeyAction | undefined => {
  switch (key.toLowerCase()) {
    case 'a':
      return isSelecting ? { kind: 'selectAll' } : undefined;
    case 'y':
      return { kind: 'redo' };
    case 'z':
      return { kind: shiftKey ? 'redo' : 'undo' };
    default:
      return undefined;
  }
};

/** What a key does while annotating; selected marks take the arrows. */
export const marksKeyAction = (
  event: PressedKey,
  {
    hasSelection,
    isSelecting,
  }: {
    hasSelection: boolean;
    /** `Select` is in use. */
    isSelecting: boolean;
  },
): MarksKeyAction | undefined => {
  if (event.ctrlKey || event.metaKey) {
    return commandAction(event, isSelecting);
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

const isForAnotherControl = ({ target }: MarksKeyEvent) =>
  isEditableTarget(target) || target?.getAttribute?.('role') === 'slider';

/** Does what a key asks for, and keeps it from the page then. */
export const handleMarksKey = (
  event: MarksKeyEvent,
  getContext: () => MarksPressContext,
  state: MarksPressContext['state'],
  events: MarksSurfaceEvents,
): void => {
  if (!state.isAnnotating || state.isBusy || isForAnotherControl(event)) {
    return;
  }

  const context = getContext();
  const { map, measure } = context;
  const selected = selectedMarks(context);
  const action = marksKeyAction(event, {
    hasSelection: selected.length > 0,
    isSelecting: state.tool === 'select',
  });

  if (!action) {
    return;
  }

  event.preventDefault();
  event.stopPropagation();

  switch (action.kind) {
    case 'deselect':
      events.onSelect([]);
      break;
    case 'nudge':
      events.onChange(
        selected.map((mark) => moveMark(mark, action.by, map, measure)),
      );
      break;
    case 'redo':
      events.onRedo();
      break;
    case 'remove':
      events.onErase(new Set(selected.map(({ id }) => id)));
      break;
    case 'selectAll':
      // Only what shows: a mark on a hidden part would change unseen.
      events.onSelect(
        state.marks
          .filter((mark) => markBox(mark, map, measure) !== null)
          .map(({ id }) => id),
      );
      break;
    case 'undo':
      events.onUndo();
      break;
  }
};
