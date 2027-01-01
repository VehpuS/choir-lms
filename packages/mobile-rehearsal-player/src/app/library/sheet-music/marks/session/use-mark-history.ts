import {
  changeMarks,
  continueChange,
  createMarkHistory,
  redoMarks,
  sheetMusicLocationKey,
  undoMarks,
  type MarkHistory,
  type SheetMusicLocation,
  type SheetMusicMark,
} from '@org/audio-library-models';
import { useRef, useState } from 'react';

import type { MarksStore } from '../store/marks-store';
import { getMarksStore, useFileMarks } from '../store/marks-store-instance';

type OpenHistory = { history: MarkHistory; key: string | undefined };

/**
 * One file's marks with undo and redo, each change stored as it is made. Steps
 * last until `restart` or another file; marks changed from elsewhere start a
 * new history, since undoing would drop them.
 */
export const useMarkHistory = (
  location: SheetMusicLocation | undefined,
  store: MarksStore = getMarksStore(),
) => {
  const key = location && sheetMusicLocationKey(location);
  const { hasFailed, isLoaded, marks } = useFileMarks(location, key, store);
  const [open, setOpen] = useState<OpenHistory>({
    history: createMarkHistory(marks),
    key,
  });
  const [unsavedKey, setUnsavedKey] = useState<string>();
  const isCurrent = open.key === key && open.history.marks === marks;
  const history = isCurrent ? open.history : createMarkHistory(marks);
  // Two changes can come before the next render, as while a slider is dragged.
  const latest = useRef(history);

  latest.current = history;

  const commit = (next: MarkHistory) => {
    if (!location || next === latest.current) {
      return;
    }

    latest.current = next;
    setOpen({ history: next, key });
    void store.save(location, next.marks).then((isSaved) => {
      setUnsavedKey((unsaved) =>
        isSaved ? (unsaved === key ? undefined : unsaved) : key,
      );
    });
  };

  return {
    canRedo: history.future.length > 0,
    canUndo: history.past.length > 0,
    change: (next: readonly SheetMusicMark[]) =>
      commit(changeMarks(latest.current, next)),
    /** Carries on the last change as the same step. */
    continueChange: (next: readonly SheetMusicMark[]) =>
      commit(continueChange(latest.current, next)),
    /** The marks could not be read, so nothing may be written over them. */
    hasFailedToLoad: hasFailed,
    /** The last change is on screen but not stored. */
    hasUnsaved: unsavedKey !== undefined && unsavedKey === key,
    isLoaded,
    /** The marks now, also between two renders. */
    latest: () => latest.current.marks,
    marks: history.marks,
    redo: () => commit(redoMarks(latest.current)),
    restart: () => setOpen({ history: createMarkHistory(marks), key }),
    /** Stores the marks on screen once more. */
    save: () => commit({ ...latest.current }),
    undo: () => commit(undoMarks(latest.current)),
  };
};
