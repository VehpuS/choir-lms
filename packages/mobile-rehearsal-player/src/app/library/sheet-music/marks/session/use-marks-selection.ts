import { markStyleKey, type SheetMusicMark } from '@org/audio-library-models';
import { uniq } from 'es-toolkit';
import { useMemo, useState } from 'react';

import type { MarksTool } from '../marks-tools';
import { styleOfMark } from './mark-style';

/** Several marks have a color together, or none when they differ, and no size. */
export type SelectionStyle = { color?: string; size?: number };

const styleOfGroup = (marks: readonly SheetMusicMark[]): SelectionStyle => {
  const [color, ...others] = uniq(marks.map((mark) => mark.color));

  return others.length > 0 ? {} : { color };
};

/** What `Select` has hold of: one mark to reshape, or several to change together. */
export const useMarksSelection = (options: {
  isAnnotating: boolean;
  marks: readonly SheetMusicMark[];
  tool: MarksTool;
}) => {
  const { isAnnotating, marks, tool } = options;
  const isSelecting = isAnnotating && tool === 'select';
  const [isSeveral, setIsSeveral] = useState(false);
  const [ids, setIds] = useState<readonly string[]>([]);
  // Undo may have taken a selected mark away.
  const selection = useMemo(
    () => (isSelecting ? marks.filter(({ id }) => ids.includes(id)) : []),
    [ids, isSelecting, marks],
  );
  const selectedKey = JSON.stringify(selection.map(({ id }) => id));
  const selectedIds = useMemo(
    () => JSON.parse(selectedKey) as string[],
    [selectedKey],
  );
  const selected = isSeveral ? undefined : selection[0];

  const clear = () => {
    setIds([]);
    setIsSeveral(false);
  };

  return {
    clear,
    isSelectingSeveral: isSelecting && isSeveral,
    /** More than one at a time turns `Select several` on. */
    select: (next: readonly string[]) => {
      setIds(next);

      if (next.length > 1) {
        setIsSeveral(true);
      }
    },
    /** The one mark that can be reshaped; undefined while several are chosen. */
    selected,
    selectedIds,
    selection,
    style: selected ? styleOfMark(selected) : styleOfGroup(selection),
    /** Whose presets and slider fit what is selected. */
    styleKey: selected
      ? markStyleKey(selected)
      : selection.every(({ kind }) => kind === 'highlight')
        ? ('highlight' as const)
        : ('pen' as const),
    toggleSeveral: () => {
      if (isSeveral) {
        setIds([]);
      }

      setIsSeveral(!isSeveral);
    },
  };
};
