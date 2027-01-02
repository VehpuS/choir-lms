import {
  addSheetMusicMark,
  canAddSheetMusicMark,
  createSheetMusicMarkId,
  MARK_SIZE_RANGES,
  markStyleKey,
  normalizeMarkText,
  removeSheetMusicMarks,
  replaceSheetMusicMark,
  type CommentMark,
  type MarkAnchor,
  type MarkPoint,
  type SheetMusicLocation,
  type SheetMusicMark,
  type TextMark,
} from '@org/audio-library-models';
import { useMemo, useRef, useState } from 'react';

import type {
  MarksSurface,
  MarksSurfaceEvents,
} from '../drawing/marks-surface-types';
import type { MarkShape, MarksTool } from '../marks-tools';
import { toolStyleKey } from '../shapes/mark-shapes';
import {
  withToolStyle,
  type MarkStyle,
} from '../preferences/marks-preferences';
import {
  updateMarksPreferences,
  useMarksPreferences,
} from '../preferences/marks-preferences-store';
import type { MarksStore } from '../store/marks-store';
import { duplicateMark, styleOfMark, withMarkStyle } from './mark-style';
import { useMarkHistory } from './use-mark-history';

/** What is open over the score. */
export type MarksSheetState =
  | {
      kind: 'add';
      markKind: 'comment' | 'text';
      place: { anchor: MarkAnchor; at: MarkPoint };
    }
  | { kind: 'edit'; mark: CommentMark | TextMark }
  | { kind: 'menu' }
  | { kind: 'read'; mark: CommentMark };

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
  const [selectedId, setSelectedId] = useState<string>();
  const [sheet, setSheet] = useState<MarksSheetState>();
  const isDragging = useRef(false);
  const { marks } = history;
  const selected =
    isAnnotating && tool === 'select'
      ? marks.find(({ id }) => id === selectedId)
      : undefined;
  const { shape } = preferences;
  const styledKey = selected
    ? markStyleKey(selected)
    : toolStyleKey(tool, shape);
  const style: MarkStyle | undefined = selected
    ? styleOfMark(selected)
    : styledKey && preferences.tools[styledKey];

  const add = (mark: SheetMusicMark) => {
    history.change(addSheetMusicMark(history.latest(), mark));
  };
  const remove = (ids: ReadonlySet<string>) => {
    history.change(removeSheetMusicMarks(history.latest(), ids));
    setSelectedId(undefined);
  };
  const replace = (mark: SheetMusicMark) =>
    history.change(replaceSheetMusicMark(history.latest(), mark));

  const events: MarksSurfaceEvents = {
    onAdd: add,
    onChange: replace,
    onErase: remove,
    onOpenComment: (id) => {
      const mark = marks.find((candidate) => candidate.id === id);

      if (mark?.kind === 'comment') {
        setSheet({ kind: 'read', mark });
      }
    },
    onPlace: (markKind, place) => {
      if (canAddSheetMusicMark(marks)) {
        setSheet({ kind: 'add', markKind, place });
      }
    },
    onRedo: history.redo,
    onSelect: setSelectedId,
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
              onChange: (mark) => latestEvents.current.onChange(mark),
              onErase: (ids) => latestEvents.current.onErase(ids),
              onOpenComment: (id) => latestEvents.current.onOpenComment(id),
              onPlace: (kind, place) =>
                latestEvents.current.onPlace(kind, place),
              onRedo: () => latestEvents.current.onRedo(),
              onSelect: (id) => latestEvents.current.onSelect(id),
              onUndo: () => latestEvents.current.onUndo(),
            },
            state: {
              color,
              isAnnotating,
              isBusy: sheet !== undefined,
              marks: visibleMarks,
              selectedId: selected?.id,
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
      selected?.id,
      shape,
      sheet,
      size,
      tool,
      visibleMarks,
    ],
  );

  /** Gives the selected mark, or else the tool, another color or size. */
  const changeStyle = (
    change: Partial<MarkStyle>,
    phase: StyleChangePhase = 'step',
  ) => {
    if (!selected) {
      if (styledKey) {
        updateMarksPreferences((current) =>
          withToolStyle(current, styledKey, change),
        );
      }

      return;
    }

    const next = replaceSheetMusicMark(
      history.latest(),
      withMarkStyle(
        history.latest().find(({ id }) => id === selected.id) ?? selected,
        change,
      ),
    );

    if (phase === 'drag' && isDragging.current) {
      history.continueChange(next);
    } else {
      history.change(next);
    }

    isDragging.current = phase === 'drag';
  };

  /** Adds or changes what the open sheet is about; an empty text removes it. */
  const saveText = (value: string) => {
    if (sheet?.kind !== 'add' && sheet?.kind !== 'edit') {
      return;
    }

    const kind = sheet.kind === 'add' ? sheet.markKind : sheet.mark.kind;
    const text = normalizeMarkText(kind, value);

    setSheet(undefined);

    if (sheet.kind === 'edit') {
      if (text === undefined) {
        remove(new Set([sheet.mark.id]));
      } else if (text !== sheet.mark.text) {
        replace({ ...sheet.mark, text });
      }

      return;
    }

    if (text === undefined) {
      return;
    }

    const own = {
      ...sheet.place,
      color: preferences.tools[kind].color,
      createdAt: new Date().toISOString(),
      id: createSheetMusicMarkId(),
      text,
    };

    if (kind === 'comment') {
      add({ ...own, kind });

      return;
    }

    add({
      ...own,
      kind,
      size: preferences.tools.text.size ?? MARK_SIZE_RANGES.text.min,
    });
    // Ready to be nudged into place.
    setTool('select');
    setSelectedId(own.id);
  };

  return {
    canRedo: history.canRedo,
    canUndo: history.canUndo,
    changeStyle,
    closeSheet: () => setSheet(undefined),
    deleteSelected: () => {
      if (selected) {
        remove(new Set([selected.id]));
      }
    },
    duplicateSelected: () => {
      if (selected && canAddSheetMusicMark(marks)) {
        const copy = duplicateMark(selected);

        add(copy);
        setSelectedId(copy.id);
      }
    },
    /** Edits the selected text or comment, or the comment being read. */
    edit: () => {
      const mark = sheet?.kind === 'read' ? sheet.mark : selected;

      if (mark?.kind === 'text' || mark?.kind === 'comment') {
        setSheet({ kind: 'edit', mark });
      }
    },
    endStyleDrag: () => {
      isDragging.current = false;
    },
    finish: () => {
      setIsAnnotating(false);
      setSelectedId(undefined);
      setSheet(undefined);
    },
    hasFailedToLoad: history.hasFailedToLoad,
    hasMarks: marks.length > 0,
    hasUnsaved: history.hasUnsaved,
    isAnnotating,
    isFull: !canAddSheetMusicMark(marks),
    isHidden: preferences.isHidden,
    isReady: history.isLoaded,
    openMenu: () => setSheet({ kind: 'menu' }),
    pickedColor: styledKey && preferences.tools[styledKey].pickedColor,
    redo: history.redo,
    removeAll: () => {
      remove(new Set(marks.map(({ id }) => id)));
      setSheet(undefined);
    },
    /** Takes away the text or comment the open sheet is about. */
    removeEdited: () => {
      if (sheet?.kind === 'edit') {
        remove(new Set([sheet.mark.id]));
        setSheet(undefined);
      }
    },
    retrySave: history.save,
    saveText,
    selected,
    setHidden: (isHidden: boolean) =>
      updateMarksPreferences((current) => ({ ...current, isHidden })),
    shape,
    sheet,
    start: () => {
      history.restart();
      setIsAnnotating(true);
    },
    style,
    styledKey,
    surface,
    tool,
    undo: history.undo,
    chooseShape: (next: MarkShape) =>
      updateMarksPreferences((current) => ({ ...current, shape: next })),
    chooseTool: (next: MarksTool) => {
      setTool(next);
      setSelectedId(undefined);
      isDragging.current = false;
    },
  };
};

export type MarksSession = ReturnType<typeof useMarksSession>;
