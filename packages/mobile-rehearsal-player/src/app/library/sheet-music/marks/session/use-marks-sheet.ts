import {
  MARK_SIZE_RANGES,
  canAddSheetMusicMarks,
  createSheetMusicMarkId,
  normalizeMarkText,
  type CommentMark,
  type MarkAnchor,
  type MarkPoint,
  type SheetMusicMark,
  type TextMark,
} from '@org/audio-library-models';
import { useState } from 'react';

import type { MarksPreferences } from '../preferences/marks-preferences';

type MarkPlace = { anchor: MarkAnchor; at: MarkPoint };

/** What is open over the score. */
export type MarksSheetState =
  | { kind: 'add'; markKind: 'comment' | 'text'; place: MarkPlace }
  | { kind: 'edit'; mark: CommentMark | TextMark }
  | { kind: 'menu' }
  | { kind: 'read'; mark: CommentMark };

type MarksSheetOptions = {
  marks: readonly SheetMusicMark[];
  onAdd: (mark: SheetMusicMark) => void;
  /** A text was just written, ready to be nudged into place. */
  onAddedText: (id: string) => void;
  onChange: (mark: SheetMusicMark) => void;
  onRemove: (id: string) => void;
  preferences: MarksPreferences;
};

/** The sheet for a mark's words, and the marks menu. */
export const useMarksSheet = ({
  marks,
  onAdd,
  onAddedText,
  onChange,
  onRemove,
  preferences,
}: MarksSheetOptions) => {
  const [sheet, setSheet] = useState<MarksSheetState>();
  const close = () => setSheet(undefined);

  const addText = (
    kind: 'comment' | 'text',
    place: MarkPlace,
    text: string,
  ) => {
    const own = {
      ...place,
      color: preferences.tools[kind].color,
      createdAt: new Date().toISOString(),
      id: createSheetMusicMarkId(),
      text,
    };

    if (kind === 'comment') {
      onAdd({ ...own, kind });

      return;
    }

    onAdd({
      ...own,
      kind,
      size: preferences.tools.text.size ?? MARK_SIZE_RANGES.text.min,
    });
    onAddedText(own.id);
  };

  return {
    ask: (markKind: 'comment' | 'text', place: MarkPlace) => {
      if (canAddSheetMusicMarks(marks)) {
        setSheet({ kind: 'add', markKind, place });
      }
    },
    close,
    /** Opens the words of a text or comment for a change. */
    edit: (mark: SheetMusicMark | undefined) => {
      if (mark?.kind === 'text' || mark?.kind === 'comment') {
        setSheet({ kind: 'edit', mark });
      }
    },
    openMenu: () => setSheet({ kind: 'menu' }),
    read: (id: string) => {
      const mark = marks.find((candidate) => candidate.id === id);

      if (mark?.kind === 'comment') {
        setSheet({ kind: 'read', mark });
      }
    },
    /** Takes away the text or comment the open sheet is about. */
    removeEdited: () => {
      if (sheet?.kind === 'edit') {
        onRemove(sheet.mark.id);
        close();
      }
    },
    /** Adds or changes what the open sheet is about; an empty text removes it. */
    saveText: (value: string) => {
      if (sheet?.kind !== 'add' && sheet?.kind !== 'edit') {
        return;
      }

      const kind = sheet.kind === 'add' ? sheet.markKind : sheet.mark.kind;
      const text = normalizeMarkText(kind, value);

      close();

      if (sheet.kind === 'add') {
        if (text !== undefined) {
          addText(kind, sheet.place, text);
        }
      } else if (text === undefined) {
        onRemove(sheet.mark.id);
      } else if (text !== sheet.mark.text) {
        onChange({ ...sheet.mark, text });
      }
    },
    sheet,
  };
};
