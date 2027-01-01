import type {
  CompositeTrack,
  DriveAudioSource,
  LibrarySheetMusic,
  NamedLoop,
  Playlist,
  RehearsalLibraryEntityKind,
  RehearsalLibraryFileLinkNode,
  RehearsalLibraryFileTree,
} from '@org/audio-library-models';
import AsyncStorage, {
  type AsyncStorageStatic,
} from '@react-native-async-storage/async-storage';

import { recoverInterruptedLibraryReplace } from './library-replace-storage';
import {
  parseStoredRehearsalLibraryFileTree,
  syncRehearsalLibraryFileTree,
  type RehearsalLibraryEntityCollections,
} from './rehearsal-library-files';

export type StoredCollectionKind =
  | 'sources'
  | 'loops'
  | 'playlists'
  | 'composites'
  | 'sheet-music';

type CanonicalCollectionReader = {
  listComposites(ownerId: string): Promise<CompositeTrack[]>;
  listLoops(ownerId: string): Promise<NamedLoop[]>;
  listPlaylists(ownerId: string): Promise<Playlist[]>;
  listSheetMusic(ownerId: string): Promise<LibrarySheetMusic[]>;
  listSources(ownerId: string): Promise<DriveAudioSource[]>;
};

const asyncStorage = AsyncStorage as unknown as AsyncStorageStatic;

const libraryFileTreeQueueByOwnerId = new Map<string, Promise<unknown>>();

/**
 * Serializes read-modify-write access to one owner's library file tree.
 * Without this, a `refresh()`-style read racing against an explicit
 * mutation (e.g. moving a file link) can read a stale snapshot and later
 * overwrite the mutation's result, silently reverting it in memory even
 * though the mutation's own write already landed in storage.
 */
const runSerializedLibraryFileTreeOperation = <Result>(
  ownerId: string,
  operation: () => Promise<Result>,
): Promise<Result> => {
  const previousTurn =
    libraryFileTreeQueueByOwnerId.get(ownerId) ?? Promise.resolve();
  const thisTurn = previousTurn.then(operation, operation);

  libraryFileTreeQueueByOwnerId.set(
    ownerId,
    thisTurn.then(
      () => undefined,
      () => undefined,
    ),
  );

  return thisTurn;
};

export const storageKey = (entity: StoredCollectionKind, ownerId: string) => {
  return `choirlms:practice:${entity}:${ownerId}`;
};

export const libraryFileTreeStorageKey = (ownerId: string) => {
  return `choirlms:practice:library-tree:${ownerId}`;
};

const readStoredLibraryFileTree = async (ownerId: string) => {
  await recoverInterruptedLibraryReplace(ownerId);

  const value = await asyncStorage.getItem(libraryFileTreeStorageKey(ownerId));

  return parseStoredRehearsalLibraryFileTree(value);
};

export const readStoredCollection = async <Entity>(
  entity: StoredCollectionKind,
  ownerId: string,
): Promise<Entity[]> => {
  await recoverInterruptedLibraryReplace(ownerId);

  const value = await asyncStorage.getItem(storageKey(entity, ownerId));

  if (!value) {
    return [];
  }

  try {
    const parsedValue = JSON.parse(value) as Entity[];

    return Array.isArray(parsedValue) ? parsedValue : [];
  } catch {
    await asyncStorage.removeItem(storageKey(entity, ownerId));
    return [];
  }
};

export const writeStoredCollection = async <Entity>(
  entity: StoredCollectionKind,
  ownerId: string,
  values: Entity[],
) => {
  await asyncStorage.setItem(
    storageKey(entity, ownerId),
    JSON.stringify(values),
  );
  return values;
};

const writeStoredLibraryFileTreeRaw = async (
  ownerId: string,
  tree: RehearsalLibraryFileTree,
) => {
  await asyncStorage.setItem(
    libraryFileTreeStorageKey(ownerId),
    JSON.stringify(tree),
  );

  return tree;
};

export const writeStoredLibraryFileTree = (
  ownerId: string,
  tree: RehearsalLibraryFileTree,
) => {
  return runSerializedLibraryFileTreeOperation(ownerId, () => {
    return writeStoredLibraryFileTreeRaw(ownerId, tree);
  });
};

export const loadCanonicalCollections = async (
  repository: CanonicalCollectionReader,
  ownerId: string,
): Promise<RehearsalLibraryEntityCollections> => {
  return {
    composites: await repository.listComposites(ownerId),
    loops: await repository.listLoops(ownerId),
    playlists: await repository.listPlaylists(ownerId),
    sheetMusic: await repository.listSheetMusic(ownerId),
    sources: await repository.listSources(ownerId),
  };
};

export const hasCanonicalEntity = (
  entityCollections: RehearsalLibraryEntityCollections,
  fileLink: RehearsalLibraryFileLinkNode,
) => {
  const entitiesByKind: Record<
    RehearsalLibraryEntityKind,
    readonly { id: string }[]
  > = {
    track: entityCollections.sources,
    loop: entityCollections.loops,
    playlist: entityCollections.playlists,
    composite: entityCollections.composites,
    'sheet-music': entityCollections.sheetMusic,
  };

  return entitiesByKind[fileLink.entityKind].some(
    (entity) => entity.id === fileLink.entityId,
  );
};

export const persistSynchronizedLibraryFileTree = (
  repository: CanonicalCollectionReader,
  ownerId: string,
  entityCollections?: RehearsalLibraryEntityCollections,
) => {
  return runSerializedLibraryFileTreeOperation(ownerId, async () => {
    const storedTree = await readStoredLibraryFileTree(ownerId);
    const nextEntityCollections =
      entityCollections ??
      (await loadCanonicalCollections(repository, ownerId));
    const nextTree = syncRehearsalLibraryFileTree({
      existingTree: storedTree,
      entityCollections: nextEntityCollections,
    });

    if (JSON.stringify(storedTree) !== JSON.stringify(nextTree)) {
      await writeStoredLibraryFileTreeRaw(ownerId, nextTree);
    }

    return nextTree;
  });
};
