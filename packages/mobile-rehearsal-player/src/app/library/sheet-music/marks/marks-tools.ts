import type {
  MarkLineShape,
  MarkSymbol,
  SheetMusicMarkKind,
} from '@org/audio-library-models';

/** What a press on the score does while annotating. */
export type MarksTool =
  | 'select'
  | 'eraser'
  | 'shape'
  | Exclude<SheetMusicMarkKind, 'line' | 'symbol'>;

export const MARKS_TOOLS = [
  'select',
  'pen',
  'highlight',
  'shape',
  'text',
  'comment',
  'eraser',
] as const satisfies readonly MarksTool[];

/** What the `Lines and symbols` tool puts on the score. */
export type MarkShape = MarkLineShape | MarkSymbol;
