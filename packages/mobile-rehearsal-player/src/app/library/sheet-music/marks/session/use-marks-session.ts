import {
  addSheetMusicMarks,
  canAddSheetMusicMarks,
  removeSheetMusicMarks,
  replaceSheetMusicMarks,
  type SheetMusicLocation,
  type SheetMusicMark,
} from '@org/audio-library-models';
import { useMemo, useRef, useState } from 'react';

import type {
  MarksSurface,
  MarksSurfaceEvents,
} from '../drawing/marks-surface-types';
import type { MarkShape, MarksTool } from '../marks-tools';
import {
  withToolStyle,
  type MarkStyle,
} from '../preferences/marks-preferences';
import {
  updateMarksPreferences,
  useMarksPreferences,
} from '../preferences/marks-preferences-store';
import { toolStyleKey } from '../shapes/mark-shapes';
import type { MarksStore } from '../store/marks-store';
import { duplicateMark, withMarkStyle } from './mark-style';
import { useMarkHistory } from './use-mark-history';
import { useMarksSelection } from './use-marks-selection';
import { useMarksSheet } from './use-marks-sheet';

/** `drag` carries on one step until the finger lifts; `step` is one on its own. */
export type StyleChangePhase = 'drag' | 'step';

const NO_MARKS: readonly SheetMusicMark[] = [];

/** Everything the viewer needs to show, draw and change one file's marks. */
export const useMarksSession = (
  location: SheetMusicLocation | undefined,
  store?: MarksStore,
) => {
  const history = useMarkHistory(location, store);
  const preferences = useMarksPreferences();
  const [isAnnotating, setIsAnnotating] = useState(false);
  const [tool, setTool] = useState<MarksTool>('pen');
  const [pointedOut, setPointedOut] = useState<{ id: string; token: number }>();
  const isDragging = useRef(false);
  const { marks } = history;
  const comments = useMemo(
    () => marks.filter((mark) => mark.kind === 'comment'),
    [marks],
  );
  const selecting = useMarksSelection({ isAnnotating, marks, tool });
  const { isSelectingSeveral, selected, selectedIds, selection } = selecting;
  const { shape } = preferences;
  const hasSelection = selection.length > 0;
  const styledKey = hasSelection
    ? selecting.styleKey
    : toolStyleKey(tool, shape);
  const style = hasSelection
    ? selecting.style
    : styledKey && preferences.tools[styledKey];

  const add = (...added: SheetMusicMark[]) =>
    history.change(addSheetMusicMarks(history.latest(), added));
  const change = (changed: readonly SheetMusicMark[]) =>
    history.change(replaceSheetMusicMarks(history.latest(), changed));
  const remove = (ids: ReadonlySet<string>) => {
    history.change(removeSheetMusicMarks(history.latest(), ids));
    selecting.select([]);
  };
  const chooseTool = (next: MarksTool) => {
    setTool(next);
    selecting.clear();
    isDragging.current = false;
  };
  const sheets = useMarksSheet({
    marks,
    onAdd: add,
    onAddedText: (id) => {
      chooseTool('select');
      selecting.select([id]);
    },
    onChange: (mark) => change([mark]),
    onRemove: (id) => remove(new Set([id])),
    preferences,
  });
  const { sheet } = sheets;

  const events: MarksSurfaceEvents = {
    onAdd: add,
    onChange: change,
    onErase: remove,
    onOpenComment: sheets.read,
    onPlace: sheets.ask,
    onRedo: history.redo,
    onSelect: selecting.select,
    onUndo: history.undo,
  };
  // The surface keeps one object for its life and reads the newest events.
  const latestEvents = useRef(events);

  latestEvents.current = events;

  const color = style?.color ?? preferences.tools.pen.color;
  const size = style?.size ?? 1;
  const visibleMarks = preferences.isHidden && !isAnnotating ? NO_MARKS : marks;
  const surface = useMemo<MarksSurface | undefined>(
    () =>
      history.isLoaded
        ? {
            events: {
              onAdd: (mark) => latestEvents.current.onAdd(mark),
              onChange: (changed) => latestEvents.current.onChange(changed),
              onErase: (ids) => latestEvents.current.onErase(ids),
              onOpenComment: (id) => latestEvents.current.onOpenComment(id),
              onPlace: (kind, place) =>
                latestEvents.current.onPlace(kind, place),
              onRedo: () => latestEvents.current.onRedo(),
              onSelect: (ids) => latestEvents.current.onSelect(ids),
              onUndo: () => latestEvents.current.onUndo(),
            },
            state: {
              color,
              isAnnotating,
              isBusy: sheet !== undefined,
              isSelectingSeveral,
              marks: visibleMarks,
              pointedOut,
              selectedIds,
              shape,
              size,
              tool,
            },
          }
        : undefined,
    [
      color,
      history.isLoaded,
      isAnnotating,
      isSelectingSeveral,
      pointedOut,
      selectedIds,
      shape,
      sheet,
      size,
      tool,
      visibleMarks,
    ],
  );

  /** Gives the selected marks, or else the tool, another color or size. */
  const changeStyle = (
    next: Partial<MarkStyle>,
    phase: StyleChangePhase = 'step',
  ) => {
    if (!hasSelection) {
      if (styledKey) {
        updateMarksPreferences((current) =>
          withToolStyle(current, styledKey, next),
        );
      }

      return;
    }

    const styled = history
      .latest()
      .map((mark) =>
        selectedIds.includes(mark.id) ? withMarkStyle(mark, next) : mark,
      );

    if (phase === 'drag' && isDragging.current) {
      history.continueChange(styled);
    } else {
      history.change(styled);
    }

    isDragging.current = phase === 'drag';
  };

  const setHidden = (isHidden: boolean) =>
    updateMarksPreferences((current) => ({ ...current, isHidden }));

  return {
    canRedo: history.canRedo,
    canUndo: history.canUndo,
    changeStyle,
    chooseShape: (next: MarkShape) =>
      updateMarksPreferences((current) => ({ ...current, shape: next })),
    chooseTool,
    closeSheet: sheets.close,
    comments,
    deleteSelected: () => {
      if (hasSelection) {
        remove(new Set(selectedIds));
      }
    },
    /** The copies are selected in place of the first ones, ready to be moved. */
    duplicateSelected: () => {
      if (hasSelection && canAddSheetMusicMarks(marks, selection.length)) {
        const copies = selection.map(duplicateMark);

        add(...copies);
        selecting.select(copies.map(({ id }) => id));
      }
    },
    /** Edits the selected text or comment, or the comment being read. */
    edit: () => sheets.edit(sheet?.kind === 'read' ? sheet.mark : selected),
    endStyleDrag: () => {
      isDragging.current = false;
    },
    finish: () => {
      setIsAnnotating(false);
      selecting.clear();
      sheets.close();
    },
    hasFailedToLoad: history.hasFailedToLoad,
    hasMarks: marks.length > 0,
    /** All of them, also while they are hidden. */
    marks,
    hasUnsaved: history.hasUnsaved,
    isAnnotating,
    /** No room for one more mark or, with some selected, for their copies. */
    isFull: !canAddSheetMusicMarks(marks, Math.max(1, selection.length)),
    isHidden: preferences.isHidden,
    isReady: history.isLoaded,
    isSelectingSeveral,
    openMenu: sheets.openMenu,
    pickedColor: styledKey && preferences.tools[styledKey].pickedColor,
    redo: history.redo,
    removeAll: () => {
      remove(new Set(marks.map(({ id }) => id)));
      sheets.close();
    },
    removeEdited: sheets.removeEdited,
    retrySave: history.save,
    saveText: sheets.saveText,
    /** The one selected mark; undefined while several can be. */
    selected,
    selection,
    /** Scrolls to a mark and circles it; hidden marks show again. */
    pointOut: (id: string) => {
      if (preferences.isHidden) {
        setHidden(false);
      }

      setPointedOut((current) => ({ id, token: (current?.token ?? 0) + 1 }));
    },
    setHidden,
    shape,
    sheet,
    start: () => {
      history.restart();
      setIsAnnotating(true);
    },
    style,
    styledKey,
    surface,
    toggleSeveral: selecting.toggleSeveral,
    tool,
    undo: history.undo,
  };
};

export type MarksSession = ReturnType<typeof useMarksSession>;
