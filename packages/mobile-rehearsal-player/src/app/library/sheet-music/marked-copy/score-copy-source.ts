import type {
  ResolvedPartSelection,
  ScorePart,
} from '@org/audio-library-models';

import type { CopySource } from './copy-types';

/** The native app draws no scores (see `musicxml-renderer`). */
export const openScoreCopySource = async (_options: {
  currentBar: number;
  musicXml: string;
  parts: readonly ScorePart[];
  resolved: ResolvedPartSelection;
}): Promise<CopySource | null> => null;
