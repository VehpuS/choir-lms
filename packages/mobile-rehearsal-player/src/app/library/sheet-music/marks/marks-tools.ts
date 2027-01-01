import type { SheetMusicMarkKind } from '@org/audio-library-models';

/** What a press on the score does while annotating. */
export type MarksTool = 'select' | 'eraser' | SheetMusicMarkKind;

export const MARKS_TOOLS = [
  'select',
  'pen',
  'highlight',
  'text',
  'comment',
  'eraser',
] as const satisfies readonly MarksTool[];
