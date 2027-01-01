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

const linksTo = (
  tree: RehearsalLibraryFileTree,
  sheetMusicId: string,
): RehearsalLibraryFileLinkNode[] =>
  tree.fileLinks.filter(
    ({ entityId, entityKind }) =>
      entityKind === 'sheet-music' && entityId === sheetMusicId,
  );

/**
 * The score's links under its new name: `fileLink`, where the user renamed it,
 * takes the name as it is. A score has one name everywhere, so the others are
 * named with it: a name one of them has was only ever there to avoid a clash,
 * and is worked out again.
 */
const nameLinks = (options: {
  entityCollections: RehearsalLibraryEntityCollections;
  fileLink: RehearsalLibraryFileLinkNode;
  label: string;
  tree: RehearsalLibraryFileTree;
}): RehearsalLibraryFileLinkNode[] => {
  const { entityCollections, fileLink, label, tree } = options;
  const named = [{ ...fileLink, visibleName: label }];
  let nextTree = named.reduce(replaceLink, tree);

  for (const other of linksTo(tree, fileLink.entityId)) {
    if (other.id !== fileLink.id) {
      const clashName = resolveClashName({
        entityCollections,
        fileLink: other,
        label,
        tree: nextTree,
      });
      const next = { ...other, visibleName: clashName ?? label };

      named.push(next);
      nextTree = replaceLink(nextTree, next);
    }
  }

  return named;
};

/**
 * Renames a saved score from one of its links in Files. The links take the
 * name first, in one write that is refused when the link's own folder has it
 * already; then `changeRecord` gives it to the record, and the links follow
 * the record again. When the record can't take it, the links get their old
 * names back.
 */
export const renameSheetMusicInRepository = async (
  repository: SheetMusicTreeRepository,
  ownerId: string,
  options: {
    /** Resolves to false when the record no longer exists. */
    changeRecord: () => Promise<boolean>;
    fileLink: RehearsalLibraryFileLinkNode;
    label: string;
  },
): Promise<RehearsalLibraryFileTree> => {
  const { changeRecord, fileLink, label } = options;
  const entityCollections = await loadCanonicalCollections(repository, ownerId);
  const tree = await persistSynchronizedLibraryFileTree(
    repository,
    ownerId,
    entityCollections,
  );
  const named = nameLinks({ entityCollections, fileLink, label, tree });
  const namedTree = await repository.saveLibraryNodes(ownerId, {
    fileLinks: named,
  });

  try {
    if (!(await changeRecord())) {
      throw new Error('This sheet music is no longer in the library.');
    }
  } catch (error) {
    await repository
      .saveLibraryNodes(ownerId, {
        fileLinks: linksTo(tree, fileLink.entityId),
      })
      .catch(() => undefined);

    throw error;
  }

  // Every link already shows the right name, so failing here changes nothing
  // the user sees, and the next rename works the names out again.
  return repository
    .saveLibraryNodes(ownerId, {
      fileLinks: named
        .filter(({ visibleName }) => visibleName === label)
        .map((link) => omit(link, ['visibleName'])),
    })
    .catch(() => namedTree);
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
