import {
  parseCompositeTrack,
  type CompositeTrack,
} from '@org/audio-library-models';

import { createParsedCollectionStorage } from './parsed-collection-storage.ts';

/**
 * The `composites` collection in local library storage (composite-tracks
 * design, Migration): additive, so older data is untouched and a build that
 * does not know the collection never reads it.
 */
const storage = createParsedCollectionStorage('composites', (stored) =>
  stored.flatMap((entry) => parseCompositeTrack(entry) ?? []),
);

export const listStoredComposites = (
  ownerId: string,
): Promise<CompositeTrack[]> => storage.list(ownerId);

/**
 * Applies a change to the owner's composites and saves the result. `change`
 * sees the latest saved list, so it can be worked out from the current value.
 */
export const updateStoredComposites = (
  ownerId: string,
  change: (composites: CompositeTrack[]) => CompositeTrack[],
): Promise<CompositeTrack[]> => storage.update(ownerId, change);
