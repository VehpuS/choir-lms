import {
  parseLibrarySheetMusicList,
  type LibrarySheetMusic,
  type RehearsalLibraryFileLinkNode,
} from '@org/audio-library-models';

import { createParsedCollectionStorage } from './parsed-collection-storage.ts';
import type { PracticeRepository } from './practice-repository';
import {
  loadCanonicalCollections,
  persistSynchronizedLibraryFileTree,
} from './practice-repository-storage.ts';
import {
  resolveRehearsalLibraryAvailableNodeName,
  resolveSiblingNodeNames,
} from './rehearsal-library-file-guards.ts';
import { createRehearsalLibraryDefaultFileLinkNode } from './rehearsal-library-files.ts';

/**
 * The `sheet-music` collection: sheet music saved as library files
 * (sheet-music-library design 1). Additive, like composites. What a track
 * links to stays on the track's own record.
 */
const storage = createParsedCollectionStorage(
  'sheet-music',
  parseLibrarySheetMusicList,
);

export const listStoredSheetMusic = (
  ownerId: string,
): Promise<LibrarySheetMusic[]> => storage.list(ownerId);

/** Applies a change worked out from the latest saved list, and saves the result. */
export const updateStoredSheetMusic = (
  ownerId: string,
  change: (saved: LibrarySheetMusic[]) => LibrarySheetMusic[],
): Promise<LibrarySheetMusic[]> => storage.update(ownerId, change);

/** The file link that places a saved score in a folder (same id the tree sync would give it). */
export const createSheetMusicFileLink = (
  sheetMusic: Pick<LibrarySheetMusic, 'id'>,
  parentFolderId: string,
): RehearsalLibraryFileLinkNode => ({
  ...createRehearsalLibraryDefaultFileLinkNode('sheet-music', sheetMusic.id),
  parentFolderId,
});

type SheetMusicRepository = Pick<
  PracticeRepository,
  | 'listComposites'
  | 'listLoops'
  | 'listPlaylists'
  | 'listSheetMusic'
  | 'listSources'
>;

const FOLDER_NAME_SUFFIX = ' (sheet music)';

/**
 * Files a new score in a folder. A score is often called what its track is
 * called, and a folder holds each name once, so there it then shows as
 * `<name> (sheet music)`.
 */
export const placeSheetMusicInFolder = async (
  repository: SheetMusicRepository &
    Pick<PracticeRepository, 'saveLibraryFileLink'>,
  ownerId: string,
  sheetMusic: LibrarySheetMusic,
  folderId: string,
) => {
  const fileLink = createSheetMusicFileLink(sheetMusic, folderId);
  const entityCollections = await loadCanonicalCollections(repository, ownerId);
  const tree = await persistSynchronizedLibraryFileTree(
    repository,
    ownerId,
    entityCollections,
  );
  const reservedNames = resolveSiblingNodeNames({
    entityCollections,
    excludedFileLinkId: fileLink.id,
    parentFolderId: folderId,
    tree,
  });
  const { label } = sheetMusic.source;
  const isFree =
    resolveRehearsalLibraryAvailableNodeName({
      reservedNames,
      sourceName: label,
    }) === label;

  return repository.saveLibraryFileLink(ownerId, {
    ...fileLink,
    ...(isFree
      ? {}
      : {
          visibleName: resolveRehearsalLibraryAvailableNodeName({
            reservedNames,
            sourceName: `${label}${FOLDER_NAME_SUFFIX}`,
          }),
        }),
  });
};

/** Removes a saved score and its links in Files; nothing else refers to it. */
export const deleteSheetMusicFromRepository = async (
  repository: SheetMusicRepository,
  ownerId: string,
  sheetMusicId: string,
): Promise<LibrarySheetMusic[]> => {
  const next = await updateStoredSheetMusic(ownerId, (saved) =>
    saved.filter(({ id }) => id !== sheetMusicId),
  );

  await persistSynchronizedLibraryFileTree(repository, ownerId);

  return next;
};
