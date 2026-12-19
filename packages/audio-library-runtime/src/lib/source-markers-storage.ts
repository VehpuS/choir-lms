import {
  addMarkerToList,
  deleteMarkerFromList,
  moveMarkerInList,
  renameMarkerInList,
  type DriveAudioSource,
  type MarkerAddition,
  type MarkerListEdit,
  type TrackMarker,
} from '@org/audio-library-models';
import { omit } from 'es-toolkit/compat';

import { writeStoredCollection } from './practice-repository-storage';

export type { MarkerAddition } from '@org/audio-library-models';

type MarkersRepository = {
  listSources(ownerId: string): Promise<DriveAudioSource[]>;
};

export type MarkerWriteStatus =
  | 'ok'
  | 'not-found'
  | 'marker-not-found'
  | 'limit-reached'
  | 'invalid-name'
  | 'invalid-position';

export type MarkerWriteResult = {
  status: MarkerWriteStatus;
  sources: DriveAudioSource[];
  /** The marker that was added or changed, when the write succeeded. */
  marker?: TrackMarker;
};

/**
 * Applies one edit (from `marker-list-edits` in the models, shared with
 * composites) to a single track's `markers` list and writes only that field.
 * An empty list removes the field, and an unknown track id leaves the library
 * untouched.
 */
const editSourceMarkers = async (
  repository: MarkersRepository,
  ownerId: string,
  sourceId: string,
  edit: (source: DriveAudioSource) => MarkerListEdit,
): Promise<MarkerWriteResult> => {
  const sources = await repository.listSources(ownerId);
  const target = sources.find((source) => source.id === sourceId);

  if (!target) {
    return { status: 'not-found', sources };
  }

  const result = edit(target);

  if (result.status !== 'ok') {
    return { status: result.status, sources };
  }

  const nextSources = sources.map((source) => {
    if (source.id !== sourceId) {
      return source;
    }

    const sourceWithoutMarkers = omit(source, ['markers']);

    return result.markers
      ? { ...sourceWithoutMarkers, markers: result.markers }
      : sourceWithoutMarkers;
  });

  await writeStoredCollection('sources', ownerId, nextSources);

  return { status: 'ok', sources: nextSources, marker: result.marker };
};

export const addMarkerToRepository = (
  repository: MarkersRepository,
  ownerId: string,
  sourceId: string,
  addition: MarkerAddition,
) =>
  editSourceMarkers(repository, ownerId, sourceId, (source) =>
    addMarkerToList(source.markers, addition, {
      durationMs: source.durationMs,
    }),
  );

export const renameMarkerInRepository = (
  repository: MarkersRepository,
  ownerId: string,
  sourceId: string,
  markerId: string,
  name: string,
) =>
  editSourceMarkers(repository, ownerId, sourceId, (source) =>
    renameMarkerInList(source.markers, markerId, name),
  );

const isUsablePosition = (positionMs: number): boolean => {
  return Number.isFinite(positionMs) && positionMs >= 0;
};

export const moveMarkerInRepository = (
  repository: MarkersRepository,
  ownerId: string,
  sourceId: string,
  markerId: string,
  positionMs: number,
) =>
  isUsablePosition(positionMs)
    ? editSourceMarkers(repository, ownerId, sourceId, (source) =>
        moveMarkerInList(source.markers, markerId, positionMs, {
          durationMs: source.durationMs,
        }),
      )
    : repository
        .listSources(ownerId)
        .then((sources) => ({ status: 'invalid-position' as const, sources }));

export const deleteMarkerFromRepository = (
  repository: MarkersRepository,
  ownerId: string,
  sourceId: string,
  markerId: string,
) =>
  editSourceMarkers(repository, ownerId, sourceId, (source) =>
    deleteMarkerFromList(source.markers, markerId),
  );
