import type {
  IntroLookup,
  ItemIntro,
  NamedLoop,
} from '@org/audio-library-models';
import { useEffect } from 'react';

/**
 * The library's intros, for playback to find an item's intro when it starts
 * (track-lead-in 3.2): a loop's own, and an adjusted track's parent's. The
 * library screens hold the saved tracks and loops; playback reads them here.
 */

type WithIntro = { id: string; intro?: ItemIntro };

const byId = <Item extends WithIntro>(items: readonly Item[]) =>
  new Map(items.map((item) => [item.id, item] as const));

let tracks = new Map<string, WithIntro>();
let loops = new Map<string, Pick<NamedLoop, 'id' | 'intro'>>();

const lookup: IntroLookup = {
  track: (id) => tracks.get(id),
  loop: (id) => loops.get(id),
};

export const getIntroLookup = (): IntroLookup => lookup;

export const setIntroLookupSources = (sources: {
  tracks: readonly WithIntro[];
  loops: readonly Pick<NamedLoop, 'id' | 'intro'>[];
}) => {
  tracks = byId(sources.tracks);
  loops = byId(sources.loops);
};

/** Keeps the lookup in step with the library lists a screen holds. */
export const useIntroLookupSources = (
  savedTracks: readonly WithIntro[],
  savedLoops: readonly Pick<NamedLoop, 'id' | 'intro'>[],
) => {
  useEffect(() => {
    setIntroLookupSources({ tracks: savedTracks, loops: savedLoops });
  }, [savedTracks, savedLoops]);
};

/**
 * Whether a saved item has its own intro, for its menu's `Add lead-in` or
 * `Edit lead-in` (track-lead-in 7.2). An adjusted track without one plays its
 * parent's, but the sheet edits its own, so it reads `Add lead-in`.
 */
export const hasOwnIntro = (item: {
  kind: string;
  loopId?: string;
  sourceId: string;
}): boolean => {
  const owner =
    item.kind === 'loop' && item.loopId !== undefined
      ? loops.get(item.loopId)
      : tracks.get(item.sourceId);

  return owner?.intro !== undefined;
};
