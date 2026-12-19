import {
  resolveLyricsOwner,
  type SheetMusicSource,
} from '@org/audio-library-models';

import { isViewableSource, resolveExternalUrl } from '../viewer/model';

/**
 * What a `sheet-music-view` request opens (stem-sheet-music-shortcut design
 * Decision 3): the viewer on that source, or, for a link the viewer cannot
 * show, the link outside the app. A source that is no longer on the track
 * falls back to the track's manager list; a track that is gone opens nothing.
 * The list is the owning track's, as for `sheet-music` (design Decision 8 of
 * the sheet music change).
 */
export type SheetMusicViewTarget<Source> =
  | { kind: 'viewer'; item: Source; sheetMusicId: string }
  | { kind: 'external'; url: string }
  | { kind: 'manager'; item: Source };

type ViewableTrack = {
  id: string;
  adjustment?: { sourceRef: string };
  sheetMusic?: readonly SheetMusicSource[];
};

export const resolveSheetMusicViewTarget = <Source extends ViewableTrack>(
  input: {
    trackId: string;
    sheetMusicId?: string;
  },
  savedSources: readonly Source[],
): SheetMusicViewTarget<Source> | null => {
  const item = savedSources.find(({ id }) => id === input.trackId);
  const owner = item ? resolveLyricsOwner(item, savedSources) : null;

  if (!item || !owner) {
    return null;
  }

  const source = owner.sheetMusic?.find(({ id }) => id === input.sheetMusicId);

  if (!source) {
    return { kind: 'manager', item };
  }

  return isViewableSource(source)
    ? { kind: 'viewer', item, sheetMusicId: source.id }
    : { kind: 'external', url: resolveExternalUrl(source) };
};
