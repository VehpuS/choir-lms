import {
  isDriveSourceLocation,
  isNamedLoop,
  normalizeItemIntro,
  parseLoopTransform,
  parseSourceAdjustment,
  parseSourceLyrics,
  parseOriginalRecordingLinks,
  parseSourceSheetMusic,
  parseTrackMarkers,
  withResolvedTagAddedAt,
  type CompositeTrack,
  type DriveAudioSource,
  type NamedLoop,
  type RehearsalLibraryFileTree,
} from '@org/audio-library-models';

import { omit } from 'es-toolkit/compat';

import { writeStoredLibraryFileTree } from './practice-repository-storage';
import {
  REHEARSAL_LIBRARY_ROOT_FOLDER_ID,
  removeRehearsalLibraryFileLinkNode,
  resolveBackfilledCreatedAt,
} from './rehearsal-library-files';

type LibraryFolderDeletionRepository = {
  deleteComposite(ownerId: string, compositeId: string): Promise<unknown[]>;
  deleteLoop(ownerId: string, loopId: string): Promise<NamedLoop[]>;
  deletePlaylist(ownerId: string, playlistId: string): Promise<unknown[]>;
  deleteSheetMusic(ownerId: string, sheetMusicId: string): Promise<unknown[]>;
  deleteSource(ownerId: string, sourceId: string): Promise<DriveAudioSource[]>;
  deleteLibraryFileLink(
    ownerId: string,
    fileLinkId: string,
  ): Promise<RehearsalLibraryFileTree>;
  listLibraryFileTree(ownerId: string): Promise<RehearsalLibraryFileTree>;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const hasNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

const normalizeStoredLoop = (options: {
  loop: unknown;
  sourceNameById: ReadonlyMap<string, string>;
  compositeNameById: ReadonlyMap<string, string>;
}): NamedLoop | null => {
  if (!isRecord(options.loop) || !hasNonEmptyString(options.loop.sourceId)) {
    return null;
  }

  // A loop on a composite takes its name from the composite; an owner kind
  // this build does not know is dropped, leaving a loop whose track is gone
  // rather than losing the loop.
  const isComposite = options.loop.ownerKind === 'composite';
  const sourceName =
    (isComposite ? options.compositeNameById : options.sourceNameById).get(
      options.loop.sourceId,
    ) ??
    (hasNonEmptyString(options.loop.sourceName)
      ? options.loop.sourceName
      : null);

  if (!sourceName) {
    return null;
  }

  const {
    intro: storedIntro,
    transform: storedTransform,
    ...loopWithoutTransform
  } = omit(options.loop, ['ownerKind']);
  const transform = parseLoopTransform(storedTransform);
  const intro = normalizeItemIntro(storedIntro, { kind: 'loop' });
  const normalizedLoop = {
    ...loopWithoutTransform,
    ...(transform ? { transform } : {}),
    ...(intro ? { intro } : {}),
    ...(isComposite ? { ownerKind: 'composite' as const } : {}),
    sourceId: options.loop.sourceId,
    sourceName,
  };

  return isNamedLoop(normalizedLoop) ? normalizedLoop : null;
};

export const normalizeStoredSources = (
  sources: DriveAudioSource[],
): DriveAudioSource[] => {
  const nameBySourceId = new Map(
    sources.map((source) => [source.id, source.name] as const),
  );

  return sources.flatMap((source) => {
    const {
      adjustment: storedAdjustment,
      intro: storedIntro,
      lyrics: storedLyrics,
      markers: storedMarkers,
      originalLinks: storedOriginalLinks,
      sheetMusic: storedSheetMusic,
      sourceLocation,
      ...sourceWithoutLocation
    } = source;
    const adjustment = parseSourceAdjustment(storedAdjustment);

    // A record that claims to be adjusted but cannot be read as such would
    // otherwise surface as a second plain copy of its source's audio.
    if (storedAdjustment !== undefined && !adjustment) {
      return [];
    }

    const createdAt = resolveBackfilledCreatedAt(source.createdAt);
    const lyrics = parseSourceLyrics(storedLyrics);
    const sheetMusic = parseSourceSheetMusic(storedSheetMusic);
    const markers = parseTrackMarkers(storedMarkers);
    const originalLinks = parseOriginalRecordingLinks(storedOriginalLinks);
    const intro = normalizeItemIntro(storedIntro, {
      kind: 'track',
      durationMs: source.durationMs,
    });

    return [
      {
        ...withResolvedTagAddedAt(
          sourceWithoutLocation,
          source.tagAddedAt,
          createdAt,
        ),
        ...(isDriveSourceLocation(sourceLocation) ? { sourceLocation } : {}),
        ...(lyrics ? { lyrics } : {}),
        ...(sheetMusic ? { sheetMusic } : {}),
        ...(markers ? { markers } : {}),
        ...(originalLinks ? { originalLinks } : {}),
        ...(intro ? { intro } : {}),
        ...(adjustment
          ? {
              adjustment: {
                ...adjustment,
                sourceName:
                  nameBySourceId.get(adjustment.sourceRef) ??
                  adjustment.sourceName,
              },
            }
          : {}),
        createdAt,
      },
    ];
  });
};

export const resolveSourceForSave = (options: {
  priorSource?: DriveAudioSource;
  savedAt: string;
  source: DriveAudioSource;
}): DriveAudioSource => {
  const tags = options.source.tags ?? options.priorSource?.tags;
  const sourceLocation =
    options.source.sourceLocation ?? options.priorSource?.sourceLocation;
  // Re-saving a track (for example when Drive metadata is refreshed) must not
  // drop lyrics, sheet music, markers, original links or an intro the incoming
  // record does not know about.
  const lyrics = options.source.lyrics ?? options.priorSource?.lyrics;
  const sheetMusic =
    options.source.sheetMusic ?? options.priorSource?.sheetMusic;
  const markers = options.source.markers ?? options.priorSource?.markers;
  const originalLinks =
    options.source.originalLinks ?? options.priorSource?.originalLinks;
  const intro = options.source.intro ?? options.priorSource?.intro;
  const sourceWithPreservedMetadata: DriveAudioSource = {
    ...options.source,
    ...(lyrics === undefined ? {} : { lyrics }),
    ...(sheetMusic === undefined ? {} : { sheetMusic }),
    ...(markers === undefined ? {} : { markers }),
    ...(originalLinks === undefined ? {} : { originalLinks }),
    ...(intro === undefined ? {} : { intro }),
    ...(tags === undefined ? {} : { tags }),
    ...(sourceLocation === undefined ? {} : { sourceLocation }),
  };

  return {
    ...withResolvedTagAddedAt(
      sourceWithPreservedMetadata,
      options.priorSource?.tagAddedAt,
      options.savedAt,
    ),
    createdAt: options.priorSource?.createdAt ?? options.source.createdAt,
  };
};

export const normalizeStoredLoops = (options: {
  loops: unknown[];
  sources: DriveAudioSource[];
  /** A composite loop's name follows its composite (composite-loops-and-markers 2.2). */
  composites?: readonly Pick<CompositeTrack, 'id' | 'name'>[];
}) => {
  const sourceNameById = new Map(
    options.sources.map((source) => {
      return [source.id, source.name] as const;
    }),
  );
  const compositeNameById = new Map(
    (options.composites ?? []).map((composite) => {
      return [composite.id, composite.name] as const;
    }),
  );

  return options.loops.flatMap((loop) => {
    const normalizedLoop = normalizeStoredLoop({
      compositeNameById,
      loop,
      sourceNameById,
    });

    return normalizedLoop ? [normalizedLoop] : [];
  });
};

export const collectLibraryFolderSubtreeIds = (
  tree: RehearsalLibraryFileTree,
  folderId: string,
) => {
  const folderIds = new Set<string>([folderId]);
  const pendingFolderIds = [folderId];

  while (pendingFolderIds.length > 0) {
    const currentFolderId = pendingFolderIds.pop();

    if (!currentFolderId) {
      continue;
    }

    for (const folder of tree.folders) {
      if (
        folder.parentFolderId !== currentFolderId ||
        folderIds.has(folder.id)
      ) {
        continue;
      }

      folderIds.add(folder.id);
      pendingFolderIds.push(folder.id);
    }
  }

  return folderIds;
};

export const deleteLibraryFileLinkFromRepository = async (
  repository: LibraryFolderDeletionRepository,
  ownerId: string,
  fileLinkId: string,
) => {
  const tree = await repository.listLibraryFileTree(ownerId);
  const fileLink = tree.fileLinks.find((existingFileLink) => {
    return existingFileLink.id === fileLinkId;
  });

  if (!fileLink) {
    return tree;
  }

  const hasAdditionalLinks = tree.fileLinks.some((existingFileLink) => {
    return (
      existingFileLink.id !== fileLinkId &&
      existingFileLink.entityKind === fileLink.entityKind &&
      existingFileLink.entityId === fileLink.entityId
    );
  });

  if (hasAdditionalLinks) {
    return writeStoredLibraryFileTree(
      ownerId,
      removeRehearsalLibraryFileLinkNode(tree, fileLinkId),
    );
  }

  if (fileLink.entityKind === 'track') {
    await repository.deleteSource(ownerId, fileLink.entityId);
  } else if (fileLink.entityKind === 'loop') {
    await repository.deleteLoop(ownerId, fileLink.entityId);
  } else if (fileLink.entityKind === 'composite') {
    await repository.deleteComposite(ownerId, fileLink.entityId);
  } else if (fileLink.entityKind === 'sheet-music') {
    await repository.deleteSheetMusic(ownerId, fileLink.entityId);
  } else {
    await repository.deletePlaylist(ownerId, fileLink.entityId);
  }

  return repository.listLibraryFileTree(ownerId);
};

export const deleteLibraryFolderNodeFromRepository = async (
  repository: LibraryFolderDeletionRepository,
  ownerId: string,
  folderId: string,
) => {
  if (folderId === REHEARSAL_LIBRARY_ROOT_FOLDER_ID) {
    throw new Error('The root library folder cannot be deleted.');
  }

  const tree = await repository.listLibraryFileTree(ownerId);
  const folder = tree.folders.find((existingFolder) => {
    return existingFolder.id === folderId;
  });

  if (!folder) {
    return tree;
  }

  const removedFolderIds = collectLibraryFolderSubtreeIds(tree, folderId);
  const removedFileLinks = tree.fileLinks.filter((fileLink) => {
    return removedFolderIds.has(fileLink.parentFolderId);
  });

  for (const fileLink of removedFileLinks) {
    await repository.deleteLibraryFileLink(ownerId, fileLink.id);
  }

  const synchronizedTree = await repository.listLibraryFileTree(ownerId);

  return writeStoredLibraryFileTree(ownerId, {
    ...synchronizedTree,
    fileLinks: synchronizedTree.fileLinks.filter((fileLink) => {
      return !removedFolderIds.has(fileLink.parentFolderId);
    }),
    folders: synchronizedTree.folders.filter((existingFolder) => {
      return !removedFolderIds.has(existingFolder.id);
    }),
  });
};
