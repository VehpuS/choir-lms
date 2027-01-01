import {
  parseLibrarySheetMusicList,
  type LibrarySheetMusic,
  type RehearsalLibraryFileLinkNode,
  type RehearsalLibraryFileTree,
} from '@org/audio-library-models';

import { omit } from 'es-toolkit';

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
import {
  createRehearsalLibraryDefaultFileLinkNode,
  type RehearsalLibraryEntityCollections,
} from './rehearsal-library-files.ts';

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
 * The name of its own a score's link needs to show `label` in its folder, or
 * undefined when the label is free there. A score is often called what its
 * track is called, and a folder holds each name once, so there it then shows
 * as `<name> (sheet music)`.
 */
const resolveClashName = (options: {
  entityCollections: RehearsalLibraryEntityCollections;
  fileLink: RehearsalLibraryFileLinkNode;
  label: string;
  tree: RehearsalLibraryFileTree;
}): string | undefined => {
  const { entityCollections, fileLink, label, tree } = options;
  const reservedNames = resolveSiblingNodeNames({
    entityCollections,
    excludedFileLinkId: fileLink.id,
    parentFolderId: fileLink.parentFolderId,
    tree,
  });
  const isFree =
    resolveRehearsalLibraryAvailableNodeName({
      reservedNames,
      sourceName: label,
    }) === label;

  return isFree
    ? undefined
    : resolveRehearsalLibraryAvailableNodeName({
        reservedNames,
        sourceName: `${label}${FOLDER_NAME_SUFFIX}`,
      });
};

/** Files a new score in a folder, under a name that is free there. */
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
  const visibleName = resolveClashName({
    entityCollections,
    fileLink,
    label: sheetMusic.source.label,
    tree,
  });

  return repository.saveLibraryFileLink(ownerId, {
    ...fileLink,
    ...(visibleName === undefined ? {} : { visibleName }),
  });
};

type SheetMusicTreeRepository = SheetMusicRepository & {
  saveLibraryNodes(
    ownerId: string,
    nodes: { fileLinks?: RehearsalLibraryFileLinkNode[] },
  ): Promise<RehearsalLibraryFileTree>;
};

const replaceLink = (
  tree: RehearsalLibraryFileTree,
  fileLink: RehearsalLibraryFileLinkNode,
): RehearsalLibraryFileTree => ({
  ...tree,
  fileLinks: tree.fileLinks.map((other) =>
    other.id === fileLink.id ? fileLink : other,
  ),
});

/**
 * Makes room for a saved score's new name before its record takes it. The
 * renamed link gets the name, which is refused when its folder has it already.
 * A score has one name everywhere, so its other links are renamed with it: a
 * name one of them has was only ever there to avoid a clash, and is worked out
 * again. All of it is one write; `followSheetMusicName` comes after the record.
 */
export const reserveSheetMusicName = async (
  repository: SheetMusicTreeRepository,
  ownerId: string,
  fileLink: RehearsalLibraryFileLinkNode,
  label: string,
): Promise<RehearsalLibraryFileTree> => {
  const entityCollections = await loadCanonicalCollections(repository, ownerId);
  const tree = await persistSynchronizedLibraryFileTree(
    repository,
    ownerId,
    entityCollections,
  );
  const renamed = { ...fileLink, visibleName: label };
  const renamedLinks = [renamed];
  let nextTree = replaceLink(tree, renamed);

  for (const other of tree.fileLinks) {
    if (
      other.entityKind === 'sheet-music' &&
      other.entityId === fileLink.entityId &&
      other.id !== fileLink.id
    ) {
      const clashName = resolveClashName({
        entityCollections,
        fileLink: other,
        label,
        tree: nextTree,
      });
      const next = { ...other, visibleName: clashName ?? label };

      renamedLinks.push(next);
      nextTree = replaceLink(nextTree, next);
    }
  }

  return repository.saveLibraryNodes(ownerId, { fileLinks: renamedLinks });
};

/**
 * Once the record has its new name, lets the links that show exactly that name
 * take it from the record again. One with a name of its own keeps it.
 */
export const followSheetMusicName = async (
  repository: SheetMusicTreeRepository,
  ownerId: string,
  sheetMusicId: string,
  label: string,
): Promise<RehearsalLibraryFileTree> => {
  const tree = await persistSynchronizedLibraryFileTree(repository, ownerId);

  return repository.saveLibraryNodes(ownerId, {
    fileLinks: tree.fileLinks
      .filter(
        ({ entityId, entityKind, visibleName }) =>
          entityKind === 'sheet-music' &&
          entityId === sheetMusicId &&
          visibleName === label,
      )
      .map((fileLink) => omit(fileLink, ['visibleName'])),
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
