import {
  listStoredComposites,
  updateStoredComposites,
} from '@org/audio-library-runtime';
import { useEffect, useSyncExternalStore } from 'react';
import type { CompositeTrack } from '@org/audio-library-models';

import { AsyncStoragePracticeRepository } from '@org/audio-library-runtime';
import { placeNewComposite } from './place-new-composite';
import { getPreparedStemStore } from '../prepared/prepared-stem-instance';
import { pruneOrphanPreparedStems } from '../prepared/prune-orphan-prepared-stems';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../../storage/local-library-storage';
import { createCompositeStore, type CompositeStore } from './composite-store';
import { getLibraryTrack } from '../library-tracks';
import { notifyCompositeLoopsChanged } from './composite-loop-changes';
import {
  getKnownCompositeLengthMs,
  trimLoopsOfShortenedComposite,
} from './trim-composite-loops';

/**
 * What happens to a loop that starts after a shortened composite's new end
 * (composite-loops-and-markers 6.4). Moshe, 2026-12-21: "Move it to the end".
 */
const COMPOSITE_LOOP_PAST_END_RULE = 'move-to-end';

/** Cuts the composite's loops for good when a stem edit made it shorter. */
const trimLoopsAfterStemEdit = async (
  before: CompositeTrack,
  after: CompositeTrack,
) => {
  const repository = new AsyncStoragePracticeRepository();
  const changed = await trimLoopsOfShortenedComposite(before, after, {
    lengthOf: (composite) =>
      getKnownCompositeLengthMs(composite, getLibraryTrack),
    listLoops: () => repository.listLoops(LOCAL_REHEARSAL_LIBRARY_OWNER_ID),
    saveLoop: (loop) => repository.saveLoop(loop),
    deleteLoop: (loopId) =>
      repository.deleteLoop(LOCAL_REHEARSAL_LIBRARY_OWNER_ID, loopId),
    pastEnd: COMPOSITE_LOOP_PAST_END_RULE,
    now: () => new Date().toISOString(),
  });

  if (changed > 0) {
    notifyCompositeLoopsChanged();
  }
};

let instance: CompositeStore | null = null;
let hasRequestedFirstRead = false;

/** The app's one composite store, over the local library's `composites` collection. */
export const getCompositeStore = (): CompositeStore => {
  if (!instance) {
    instance = createCompositeStore({
      storage: {
        list: () => listStoredComposites(LOCAL_REHEARSAL_LIBRARY_OWNER_ID),
        update: (change) =>
          updateStoredComposites(LOCAL_REHEARSAL_LIBRARY_OWNER_ID, change),
        // Through the repository, so the composite's loops go with it.
        remove: (compositeId) =>
          new AsyncStoragePracticeRepository().deleteComposite(
            LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
            compositeId,
          ),
      },
      onCreated: (composite, placement) =>
        placeNewComposite({
          composite,
          folderId: placement.folderId,
          ownerId: LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
          repository: new AsyncStoragePracticeRepository(),
        }),
      onStemsChanged: trimLoopsAfterStemEdit,
      // Prepared stems are a cache of this composite; they go with it.
      onDeleted: (compositeId) => {
        void getPreparedStemStore()
          .deleteComposite(compositeId)
          .catch(() => undefined);
      },
    });
  }

  return instance;
};

/** The composites as of the last change; reads storage once on first use. */
export const getCompositesSnapshot = (): readonly CompositeTrack[] => {
  const store = getCompositeStore();

  if (!hasRequestedFirstRead) {
    hasRequestedFirstRead = true;
    // Only a read that worked may prune: a failed one would look like "no
    // composites" and delete every prepared stem.
    void store
      .refresh()
      .then(() =>
        pruneOrphanPreparedStems(
          getPreparedStemStore(),
          store.getSnapshot().map(({ id }) => id),
        ),
      )
      .catch(() => undefined);
  }

  return store.getSnapshot();
};

export const useComposites = (): readonly CompositeTrack[] => {
  const store = getCompositeStore();

  useEffect(() => {
    getCompositesSnapshot();
  }, []);

  return useSyncExternalStore(store.subscribe, store.getSnapshot);
};
