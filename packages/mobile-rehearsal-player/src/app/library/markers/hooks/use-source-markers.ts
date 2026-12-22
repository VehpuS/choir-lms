import {
  deriveLoopMarkers,
  isCompositeSource,
  resolveMarkerOwner,
  type DerivedLoopMarker,
  type NamedLoop,
  type TrackMarker,
} from '@org/audio-library-models';
import type {
  MarkerAddition,
  MarkerWriteStatus,
} from '@org/audio-library-runtime';
import { useCallback } from 'react';

import { getCompositeStore } from '../../composite/store/composite-store-instance';
import type { CompositeStore } from '../../composite/store/composite-store';
import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import type { LyricsItem } from '../../lyrics/hooks/use-source-lyrics';
import {
  enqueueLibraryWrite,
  practiceRepository,
} from '../../saved-rehearsal-library/use-saved-rehearsal-library';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../../storage/local-library-storage';

/** A track, adjusted track, or loop: anything whose markers resolve to a track. */
export type MarkersItem = LyricsItem;

export type SourceMarkersResolution = {
  /** The saved track that owns the markers, or null when it no longer exists. */
  owner: DriveLibrarySource | null;
  explicit: readonly TrackMarker[];
  /** Read-only markers from the owner's loops, including its adjusted copies'. */
  derived: readonly DerivedLoopMarker[];
};

export type MarkerActionResult = {
  /** `unavailable` means no write happened: no owner, or the library is read-only. */
  status: MarkerWriteStatus | 'unavailable';
  marker?: TrackMarker;
};

type ResolveOptions = {
  /** The loop being edited contributes no derived markers. */
  excludeLoopId?: string;
};

const NO_MARKERS: readonly TrackMarker[] = [];
const NO_DERIVED: readonly DerivedLoopMarker[] = [];
const UNAVAILABLE: MarkerActionResult = { status: 'unavailable' };

export const resolveSourceMarkers = (
  item: MarkersItem,
  savedSources: readonly DriveLibrarySource[],
  savedLoops: readonly NamedLoop[],
  options: ResolveOptions = {},
): SourceMarkersResolution => {
  const owner = resolveMarkerOwner(item, savedSources);

  if (!owner) {
    return { owner, explicit: NO_MARKERS, derived: NO_DERIVED };
  }

  return {
    owner,
    explicit: owner.markers ?? NO_MARKERS,
    derived: deriveLoopMarkers(owner.id, savedLoops, savedSources, options),
  };
};

type UseSourceMarkersOptions = {
  canMutateLibrary: boolean;
  refreshSources: () => Promise<void>;
  savedLoops: readonly NamedLoop[];
  /** Saved tracks plus composites' synthetic sources (`useCompositeOwnerSources`). */
  savedSources: readonly DriveLibrarySource[];
};

type MarkerWrite = Promise<{ status: MarkerWriteStatus; marker?: TrackMarker }>;

/** One edit, for a saved track (in the library) and for a composite (its store). */
type MarkerWriters = {
  track: (ownerId: string) => MarkerWrite;
  composite: (store: CompositeStore, owner: DriveLibrarySource) => MarkerWrite;
};

export const useSourceMarkers = ({
  canMutateLibrary,
  refreshSources,
  savedLoops,
  savedSources,
}: UseSourceMarkersOptions) => {
  const markersFor = useCallback(
    (item: MarkersItem, options?: ResolveOptions) =>
      resolveSourceMarkers(item, savedSources, savedLoops, options),
    [savedLoops, savedSources],
  );

  // Edits always land on the owning track, so a loop or adjusted track being
  // played edits its parent's markers (design Decision 2). A composite, or a
  // loop of one, edits the composite's own markers in its store, which
  // republishes them (composite-loops-and-markers 4.1).
  const writeMarkers = useCallback(
    async (
      item: MarkersItem,
      writers: MarkerWriters,
    ): Promise<MarkerActionResult> => {
      const owner = resolveMarkerOwner(item, savedSources);

      if (!canMutateLibrary || !owner) {
        return UNAVAILABLE;
      }

      try {
        if (isCompositeSource(owner)) {
          const result = await writers.composite(getCompositeStore(), owner);

          return { status: result.status, marker: result.marker };
        }

        const result = await enqueueLibraryWrite(() => writers.track(owner.id));

        await refreshSources();

        return { status: result.status, marker: result.marker };
      } catch {
        return UNAVAILABLE;
      }
    },
    [canMutateLibrary, refreshSources, savedSources],
  );

  const addMarker = useCallback(
    (item: MarkersItem, addition: MarkerAddition) =>
      writeMarkers(item, {
        track: (ownerId) =>
          practiceRepository.addMarker(
            LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
            ownerId,
            addition,
          ),
        composite: (store, owner) =>
          store.addMarker(owner.id, addition, {
            durationMs: owner.durationMs,
          }),
      }),
    [writeMarkers],
  );

  const renameMarker = useCallback(
    (item: MarkersItem, markerId: string, name: string) =>
      writeMarkers(item, {
        track: (ownerId) =>
          practiceRepository.renameMarker(
            LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
            ownerId,
            markerId,
            name,
          ),
        composite: (store, owner) =>
          store.renameMarker(owner.id, markerId, name),
      }),
    [writeMarkers],
  );

  const moveMarker = useCallback(
    (item: MarkersItem, markerId: string, positionMs: number) =>
      writeMarkers(item, {
        track: (ownerId) =>
          practiceRepository.moveMarker(
            LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
            ownerId,
            markerId,
            positionMs,
          ),
        composite: (store, owner) =>
          store.moveMarker(owner.id, markerId, positionMs, {
            durationMs: owner.durationMs,
          }),
      }),
    [writeMarkers],
  );

  // The result carries the removed marker so the caller can offer undo with
  // `restoreMarker`.
  const deleteMarker = useCallback(
    (item: MarkersItem, markerId: string) =>
      writeMarkers(item, {
        track: (ownerId) =>
          practiceRepository.deleteMarker(
            LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
            ownerId,
            markerId,
          ),
        composite: (store, owner) => store.deleteMarker(owner.id, markerId),
      }),
    [writeMarkers],
  );

  const restoreMarker = useCallback(
    (item: MarkersItem, marker: TrackMarker) =>
      addMarker(item, {
        id: marker.id,
        name: marker.name,
        positionMs: marker.positionMs,
        createdAt: marker.createdAt,
      }),
    [addMarker],
  );

  return {
    addMarker,
    deleteMarker,
    markersFor,
    moveMarker,
    renameMarker,
    restoreMarker,
  };
};
