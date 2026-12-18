import {
  addMarkerToList,
  deleteMarkerFromList,
  moveMarkerInList,
  renameMarkerInList,
  type CompositeTrack,
  type MarkerAddition,
  type MarkerListEdit,
  type MarkerListEditFailure,
  type TrackMarker,
} from '@org/audio-library-models';
import { omit } from 'es-toolkit/compat';

/** How a marker edit on a composite went; `not-found` is a composite that is gone. */
export type CompositeMarkerWrite = {
  status: 'ok' | 'not-found' | MarkerListEditFailure;
  marker?: TrackMarker;
};

/** The composite's length (from its stems), so a marker stays inside it. */
export type CompositeMarkerContext = { durationMs?: number };

/**
 * Markers in composite time, kept on the composite record and edited with the
 * same rules as a track's (composite-loops-and-markers 2.3).
 */
export type CompositeMarkerMethods = {
  addMarker: (
    compositeId: string,
    addition: MarkerAddition,
    context?: CompositeMarkerContext,
  ) => Promise<CompositeMarkerWrite>;
  renameMarker: (
    compositeId: string,
    markerId: string,
    name: string,
  ) => Promise<CompositeMarkerWrite>;
  moveMarker: (
    compositeId: string,
    markerId: string,
    positionMs: number,
    context?: CompositeMarkerContext,
  ) => Promise<CompositeMarkerWrite>;
  deleteMarker: (
    compositeId: string,
    markerId: string,
  ) => Promise<CompositeMarkerWrite>;
};

export const createCompositeMarkerMethods = (options: {
  update: (
    change: (composites: CompositeTrack[]) => CompositeTrack[],
  ) => Promise<CompositeTrack[]>;
  publish: (next: readonly CompositeTrack[]) => void;
}): CompositeMarkerMethods => {
  // One edit; a failed edit or an unknown composite publishes nothing.
  const editMarkers = async (
    compositeId: string,
    change: (markers: TrackMarker[] | undefined) => MarkerListEdit,
  ): Promise<CompositeMarkerWrite> => {
    let write: CompositeMarkerWrite = { status: 'not-found' };
    const next = await options.update((composites) =>
      composites.map((composite) => {
        if (composite.id !== compositeId) {
          return composite;
        }

        const result = change(composite.markers);

        if (result.status !== 'ok') {
          write = { status: result.status };

          return composite;
        }

        write = { status: 'ok', marker: result.marker };

        return result.markers
          ? { ...composite, markers: result.markers }
          : omit(composite, ['markers']);
      }),
    );

    if (write.status === 'ok') {
      options.publish(next);
    }

    return write;
  };

  return {
    addMarker: (compositeId, addition, context) =>
      editMarkers(compositeId, (markers) =>
        addMarkerToList(markers, addition, context),
      ),
    renameMarker: (compositeId, markerId, name) =>
      editMarkers(compositeId, (markers) =>
        renameMarkerInList(markers, markerId, name),
      ),
    moveMarker: (compositeId, markerId, positionMs, context) =>
      editMarkers(compositeId, (markers) =>
        moveMarkerInList(markers, markerId, positionMs, context),
      ),
    deleteMarker: (compositeId, markerId) =>
      editMarkers(compositeId, (markers) =>
        deleteMarkerFromList(markers, markerId),
      ),
  };
};
