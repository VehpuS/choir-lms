import {
  MAX_TRACK_MARKERS,
  nextAutomaticMarkerName,
  normalizeMarkerName,
  parseTrackMarkers,
  type TrackMarker,
} from './track-markers.ts';

/**
 * Edits to one owner's `markers` list, shared by saved tracks (runtime
 * storage) and composites (the composite store), so both clamp, name and cap
 * the same way (composite-loops-and-markers 2.3).
 */
export type MarkerListEditFailure =
  | 'marker-not-found'
  | 'limit-reached'
  | 'invalid-name'
  | 'invalid-position';

export type MarkerListEdit =
  | {
      status: 'ok';
      /** Parsed (ordered, capped); `undefined` means the list is now empty. */
      markers: TrackMarker[] | undefined;
      marker: TrackMarker;
    }
  | { status: MarkerListEditFailure };

/**
 * `id` and `createdAt` are only supplied to restore a deleted marker (undo),
 * which re-adds it exactly as it was. `name` falls back to `Marker N`.
 */
export type MarkerAddition = {
  positionMs: number;
  name?: string;
  id?: string;
  createdAt?: string;
};

export type MarkerListContext = {
  /** The owner's length; a position past it is pulled back to it. */
  durationMs?: number;
  createId?: () => string;
  now?: () => string;
};

const createMarkerId = () =>
  `marker:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const isUsablePosition = (positionMs: number): boolean => {
  return Number.isFinite(positionMs) && positionMs >= 0;
};

/** A marker stays inside the audio when its length is known. */
export const clampMarkerPosition = (
  positionMs: number,
  durationMs?: number,
): number => {
  const rounded = Math.round(positionMs);

  return durationMs === undefined ? rounded : Math.min(rounded, durationMs);
};

const done = (markers: TrackMarker[], marker: TrackMarker): MarkerListEdit => ({
  status: 'ok',
  markers: parseTrackMarkers(markers),
  marker,
});

export const addMarkerToList = (
  markers: readonly TrackMarker[] | undefined,
  addition: MarkerAddition,
  context: MarkerListContext = {},
): MarkerListEdit => {
  const current = markers ?? [];

  if (!isUsablePosition(addition.positionMs)) {
    return { status: 'invalid-position' };
  }

  if (current.length >= MAX_TRACK_MARKERS) {
    return { status: 'limit-reached' };
  }

  const typedName = normalizeMarkerName(addition.name ?? '');
  const marker: TrackMarker = {
    id: addition.id ?? (context.createId ?? createMarkerId)(),
    name: typedName || nextAutomaticMarkerName(current.map(({ name }) => name)),
    positionMs: clampMarkerPosition(addition.positionMs, context.durationMs),
    createdAt:
      addition.createdAt ?? context.now?.() ?? new Date().toISOString(),
  };

  return done([...current, marker], marker);
};

const changeMarker = (
  markers: readonly TrackMarker[] | undefined,
  markerId: string,
  change: (marker: TrackMarker) => TrackMarker | null,
): MarkerListEdit => {
  const current = markers ?? [];
  const found = current.find(({ id }) => id === markerId);

  if (!found) {
    return { status: 'marker-not-found' };
  }

  const changed = change(found);

  if (!changed) {
    return { status: 'invalid-name' };
  }

  return done(
    current.map((marker) => (marker.id === markerId ? changed : marker)),
    changed,
  );
};

export const renameMarkerInList = (
  markers: readonly TrackMarker[] | undefined,
  markerId: string,
  name: string,
): MarkerListEdit => {
  const nextName = normalizeMarkerName(name);

  return changeMarker(markers, markerId, (marker) =>
    nextName ? { ...marker, name: nextName } : null,
  );
};

export const moveMarkerInList = (
  markers: readonly TrackMarker[] | undefined,
  markerId: string,
  positionMs: number,
  context: Pick<MarkerListContext, 'durationMs'> = {},
): MarkerListEdit => {
  if (!isUsablePosition(positionMs)) {
    return { status: 'invalid-position' };
  }

  return changeMarker(markers, markerId, (marker) => ({
    ...marker,
    positionMs: clampMarkerPosition(positionMs, context.durationMs),
  }));
};

export const deleteMarkerFromList = (
  markers: readonly TrackMarker[] | undefined,
  markerId: string,
): MarkerListEdit => {
  const current = markers ?? [];
  const removed = current.find(({ id }) => id === markerId);

  if (!removed) {
    return { status: 'marker-not-found' };
  }

  return done(
    current.filter(({ id }) => id !== markerId),
    removed,
  );
};
