import {
  resolveLyricsOwner,
  type OriginalRecordingLink,
} from '@org/audio-library-models';
import { useCallback } from 'react';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import type { LyricsItem } from '../../lyrics/hooks/use-source-lyrics';
import {
  enqueueLibraryWrite,
  practiceRepository,
} from '../../saved-rehearsal-library/use-saved-rehearsal-library';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../../storage/local-library-storage';

/** A track, adjusted track, or loop: anything whose links resolve to a track. */
export type OriginalRecordingItem = LyricsItem;

export type OriginalLinkAddition = Parameters<
  (typeof practiceRepository)['addOriginalLink']
>[2];

/** Why an addition did or did not land, so the sheet can say so. */
export type OriginalLinkAddStatus =
  | 'added'
  | 'duplicate'
  | 'failed'
  | 'full'
  | 'refused';

export type SourceOriginalLinksResolution = {
  /** The saved track that owns the list, or null when it no longer exists. */
  owner: DriveLibrarySource | null;
  links: readonly OriginalRecordingLink[];
};

const NO_LINKS: readonly OriginalRecordingLink[] = [];

export const resolveSourceOriginalLinks = (
  item: OriginalRecordingItem,
  savedSources: readonly DriveLibrarySource[],
): SourceOriginalLinksResolution => {
  const owner = resolveLyricsOwner(item, savedSources);

  return { owner, links: owner?.originalLinks ?? NO_LINKS };
};

type UseSourceOriginalLinksOptions = {
  canMutateLibrary: boolean;
  refreshSources: () => Promise<void>;
  savedSources: readonly DriveLibrarySource[];
};

/**
 * Reads and edits a track's links to its original recording. A loop or
 * adjusted track reads and writes its owning track's list, like sheet music.
 */
export const useSourceOriginalLinks = ({
  canMutateLibrary,
  refreshSources,
  savedSources,
}: UseSourceOriginalLinksOptions) => {
  const originalLinksFor = useCallback(
    (item: OriginalRecordingItem) =>
      resolveSourceOriginalLinks(item, savedSources),
    [savedSources],
  );

  const writeLinks = useCallback(
    async <Result>(
      item: OriginalRecordingItem,
      write: (ownerId: string) => Promise<Result>,
    ): Promise<Result | null> => {
      const { owner } = resolveSourceOriginalLinks(item, savedSources);

      if (!canMutateLibrary || !owner) {
        return null;
      }

      try {
        const result = await enqueueLibraryWrite(() => write(owner.id));

        await refreshSources();
        return result;
      } catch {
        return null;
      }
    },
    [canMutateLibrary, refreshSources, savedSources],
  );

  const addOriginalLink = useCallback(
    async (
      item: OriginalRecordingItem,
      addition: OriginalLinkAddition,
    ): Promise<OriginalLinkAddStatus> => {
      const outcome = await writeLinks(item, (ownerId) =>
        practiceRepository.addOriginalLink(
          LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
          ownerId,
          addition,
        ),
      );

      return outcome?.status ?? 'failed';
    },
    [writeLinks],
  );

  const renameOriginalLink = useCallback(
    async (item: OriginalRecordingItem, linkId: string, label: string) =>
      (await writeLinks(item, (ownerId) =>
        practiceRepository.renameOriginalLink(
          LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
          ownerId,
          linkId,
          label,
        ),
      )) !== null,
    [writeLinks],
  );

  const removeOriginalLink = useCallback(
    async (item: OriginalRecordingItem, linkId: string) =>
      (await writeLinks(item, (ownerId) =>
        practiceRepository.removeOriginalLink(
          LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
          ownerId,
          linkId,
        ),
      )) !== null,
    [writeLinks],
  );

  return {
    addOriginalLink,
    originalLinksFor,
    removeOriginalLink,
    renameOriginalLink,
  };
};
