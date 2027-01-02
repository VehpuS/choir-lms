import {
  sheetMusicLocationKey,
  type SheetMusicFileMarks,
  type SheetMusicSource,
} from '@org/audio-library-models';

import type { LibraryBundleSelectionScope } from './library-bundle-selection.ts';

type ScoreHolder = { sheetMusic?: readonly SheetMusicSource[] };

export type MarkedScores = {
  composites: readonly ScoreHolder[];
  sheetMusic: readonly { source: SheetMusicSource }[];
  sources: readonly ScoreHolder[];
};

/**
 * The marks a bundle carries. A library backup holds every mark on the device,
 * so a score taken off a track and put back later still finds its marks. A
 * folder share holds only marks on the scores it links.
 */
export const selectBundleMarks = (
  marks: readonly SheetMusicFileMarks[],
  scope: LibraryBundleSelectionScope,
  { composites, sheetMusic, sources }: MarkedScores,
): SheetMusicFileMarks[] => {
  if (scope.kind === 'library') {
    return [...marks];
  }

  const linked = new Set(
    [
      ...[...sources, ...composites].flatMap(
        (holder) => holder.sheetMusic ?? [],
      ),
      ...sheetMusic.map(({ source }) => source),
    ].map(({ location }) => sheetMusicLocationKey(location)),
  );

  return marks.filter(({ location }) =>
    linked.has(sheetMusicLocationKey(location)),
  );
};
