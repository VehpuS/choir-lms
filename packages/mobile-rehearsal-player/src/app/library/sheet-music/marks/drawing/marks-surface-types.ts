import type {
  MarkAnchor,
  MarkPoint,
  SheetMusicMark,
} from '@org/audio-library-models';

import type { MarkShape, MarksTool } from '../marks-tools';

/** What the drawn document shows of the marks, and what a press on it does. */
export type MarksSurfaceState = {
  /** The color and width new strokes get. */
  color: string;
  isAnnotating: boolean;
  /** A sheet or menu is open, so the keyboard belongs to it. */
  isBusy: boolean;
  marks: readonly SheetMusicMark[];
  selectedId: string | undefined;
  /** What `shape` puts on the score. */
  shape: MarkShape;
  size: number;
  tool: MarksTool;
};

export type MarksSurfaceEvents = {
  /** A stroke, line or symbol was finished. */
  onAdd: (mark: SheetMusicMark) => void;
  /** The selected mark was moved or resized. */
  onChange: (mark: SheetMusicMark) => void;
  onErase: (ids: ReadonlySet<string>) => void;
  /** A comment pin was tapped while reading. */
  onOpenComment: (id: string) => void;
  /** A tap with the text or comment tool: the mark goes here once it has words. */
  onPlace: (
    kind: 'comment' | 'text',
    place: { anchor: MarkAnchor; at: MarkPoint },
  ) => void;
  onRedo: () => void;
  onSelect: (id: string | undefined) => void;
  onUndo: () => void;
};

export type MarksSurface = {
  events: MarksSurfaceEvents;
  state: MarksSurfaceState;
};
