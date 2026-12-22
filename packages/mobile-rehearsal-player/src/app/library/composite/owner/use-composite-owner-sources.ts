import { withCompositeOwnerSources } from '@org/audio-library-models';
import { useMemo } from 'react';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import { useComposites } from '../store/composite-store-instance';

/**
 * The saved tracks plus each composite's synthetic source, for the places
 * where a loop or marker owner is resolved: markers, the loop builder, loop
 * rows (composite-loops-and-markers 4.2). Never the Tracks list, search or
 * bulk selection, where a composite is not a track.
 */
export const useCompositeOwnerSources = (
  savedSources: readonly DriveLibrarySource[],
): DriveLibrarySource[] => {
  const composites = useComposites();

  return useMemo(
    () => withCompositeOwnerSources(savedSources, composites),
    [composites, savedSources],
  );
};
