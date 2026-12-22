import {
  addToOriginalRecordingLinks,
  parseOriginalRecordingLinks,
  removeFromOriginalRecordingLinks,
  renameInOriginalRecordingLinks,
  type DriveAudioSource,
  type OriginalRecordingAddResult,
  type OriginalRecordingLink,
} from '@org/audio-library-models';
import { omit } from 'es-toolkit/compat';

import { writeStoredCollection } from './practice-repository-storage';

type OriginalLinksRepository = {
  listSources(ownerId: string): Promise<DriveAudioSource[]>;
};

export type OriginalLinkAddition = { url: string; label?: string };

export type OriginalLinkAddOutcome = {
  status: OriginalRecordingAddResult['status'];
  sources: DriveAudioSource[];
};

/**
 * Applies a change to one track's `originalLinks` and nothing else, like the
 * sheet music storage. The result is re-read through the storage parser, so
 * the cap and URL rules hold for every write; an empty list removes the field,
 * and an unknown track id leaves the library untouched.
 */
const updateSourceOriginalLinks = async (
  repository: OriginalLinksRepository,
  ownerId: string,
  sourceId: string,
  change: (current: OriginalRecordingLink[]) => OriginalRecordingLink[],
): Promise<DriveAudioSource[]> => {
  const sources = await repository.listSources(ownerId);

  if (!sources.some((source) => source.id === sourceId)) {
    return sources;
  }

  const nextSources = sources.map((source) => {
    if (source.id !== sourceId) {
      return source;
    }

    const originalLinks = parseOriginalRecordingLinks(
      change(source.originalLinks ?? []),
    );
    const sourceWithoutLinks = omit(source, ['originalLinks']);

    return originalLinks
      ? { ...sourceWithoutLinks, originalLinks }
      : sourceWithoutLinks;
  });

  await writeStoredCollection('sources', ownerId, nextSources);

  return nextSources;
};

/**
 * Appends a pasted link. The outcome says why nothing was added (not a link,
 * already there, or the track is full) so the sheet can say so.
 */
export const addOriginalLinkToRepository = async (
  repository: OriginalLinksRepository,
  ownerId: string,
  sourceId: string,
  addition: OriginalLinkAddition,
): Promise<OriginalLinkAddOutcome> => {
  let status: OriginalRecordingAddResult['status'] = 'refused';
  const sources = await updateSourceOriginalLinks(
    repository,
    ownerId,
    sourceId,
    (current) => {
      const result = addToOriginalRecordingLinks(current, addition);

      status = result.status;

      return result.status === 'added' ? result.links : current;
    },
  );

  return { status, sources };
};

export const renameOriginalLinkInRepository = (
  repository: OriginalLinksRepository,
  ownerId: string,
  sourceId: string,
  linkId: string,
  label: string,
) => {
  return updateSourceOriginalLinks(repository, ownerId, sourceId, (current) =>
    renameInOriginalRecordingLinks(current, linkId, label),
  );
};

export const removeOriginalLinkFromRepository = (
  repository: OriginalLinksRepository,
  ownerId: string,
  sourceId: string,
  linkId: string,
) => {
  return updateSourceOriginalLinks(repository, ownerId, sourceId, (current) =>
    removeFromOriginalRecordingLinks(current, linkId),
  );
};
