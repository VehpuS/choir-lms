import {
  withCompositeOwnerSources,
  type CompositeTrack,
} from '@org/audio-library-models';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';

/**
 * The sources a loop row resolves against, by id: the saved tracks plus each
 * composite's synthetic source, since a loop can belong to a composite
 * (composite-loops-and-markers 4.2).
 */
export const buildLoopSourcesById = (
  savedSources: readonly DriveLibrarySource[],
  savedComposites: readonly CompositeTrack[] = [],
): ReadonlyMap<string, DriveLibrarySource> =>
  new Map(
    withCompositeOwnerSources(savedSources, savedComposites).map((source) => [
      source.id,
      source,
    ]),
  );
