import type {
  CompositeTrack,
  DriveAudioSource,
  LibrarySheetMusic,
  NamedLoop,
  Playlist,
  RehearsalLibraryEntityKind,
  RehearsalLibraryFileLinkNode,
  RehearsalLibraryFileTree,
  RehearsalLibraryFolderNode,
} from '@org/audio-library-models';
import {
  isCompositeLoop,
  MIN_COMPOSITE_STEMS,
} from '@org/audio-library-models';

/**
 * Decides which library entities a bundle holds (library-bundle spec: a
 * folder bundle includes the dependents of its contents). Pure over library
 * state; the builder re-keys what this selects.
 */

export type LibraryBundleInput = {
  sources: readonly DriveAudioSource[];
  loops: readonly NamedLoop[];
  playlists: readonly Playlist[];
  composites: readonly CompositeTrack[];
  sheetMusic: readonly LibrarySheetMusic[];
  tree: RehearsalLibraryFileTree;
};

export type LibraryBundleSelectionScope =
  | { kind: 'library' }
  | { kind: 'folder'; folderId: string };

export type LibraryBundleSelection = {
  /** The folder whose contents sit at the top of the bundle. */
  rootFolderId: string;
  /** Folders beneath the root, in tree order. */
  folders: RehearsalLibraryFolderNode[];
  sources: DriveAudioSource[];
  loops: NamedLoop[];
  playlists: Playlist[];
  /** Composites with only their in-scope stems. */
  composites: CompositeTrack[];
  /** Saved sheet music; it refers to nothing, so only its own links bring it in. */
  sheetMusic: LibrarySheetMusic[];
  /** Links whose entity is selected; `parentFolderId` is a library id. */
  fileLinks: RehearsalLibraryFileLinkNode[];
  /** Selected entities with no link in the subtree; the builder links them at the top. */
  unlinked: { kind: RehearsalLibraryEntityKind; id: string }[];
  /** References to items outside the scope that were removed or left out. */
  leftOutReferenceCount: number;
  /** Tracks and composites from outside the folder that were added because `includeOutsideReferences` was set. */
  includedOutsideItemCount: number;
};

export type LibraryBundleSelectionOptions = {
  /**
   * Folder scope only: also bring in the items outside the folder that its
   * playlists, composites and loops refer to, instead of leaving those
   * references out. They sit at the top of the bundle.
   */
  includeOutsideReferences?: boolean;
};

const collectSubtree = (
  tree: RehearsalLibraryFileTree,
  rootFolderId: string,
): Set<string> => {
  const ids = new Set([rootFolderId]);
  let grew = true;

  while (grew) {
    grew = false;

    for (const folder of tree.folders) {
      if (
        !ids.has(folder.id) &&
        folder.parentFolderId !== null &&
        ids.has(folder.parentFolderId)
      ) {
        ids.add(folder.id);
        grew = true;
      }
    }
  }

  return ids;
};

/** Tracks linked in the scope, the originals of adjusted ones, and the adjusted tracks of all of them. */
const selectSources = (
  sources: readonly DriveAudioSource[],
  linkedTrackIds: ReadonlySet<string>,
): Set<string> => {
  const byId = new Map(sources.map((source) => [source.id, source]));
  const ids = new Set<string>();

  for (const id of linkedTrackIds) {
    const source = byId.get(id);

    if (source) {
      ids.add(source.adjustment?.sourceRef ?? id);
      ids.add(id);
    }
  }

  for (const source of sources) {
    if (source.adjustment && ids.has(source.adjustment.sourceRef)) {
      ids.add(source.id);
    }
  }

  return new Set([...ids].filter((id) => byId.has(id)));
};

/** Whether a loop's owner, a track or a composite (composite-loops-and-markers 6.1), is selected. */
const isLoopOwnerIn = (
  loop: Pick<NamedLoop, 'ownerKind' | 'sourceId'>,
  owners: {
    sourceIds: ReadonlySet<string>;
    compositeIds: ReadonlySet<string>;
  },
) =>
  (isCompositeLoop(loop) ? owners.compositeIds : owners.sourceIds).has(
    loop.sourceId,
  );

type LinkedEntityIds = Record<
  Exclude<RehearsalLibraryEntityKind, 'sheet-music'>,
  ReadonlySet<string>
>;

/**
 * What a folder's playlists, composites and loops point at outside it, found
 * once from the folder's own contents so pulling one item in never snowballs
 * into more playlists (design Decision 4).
 */
const collectOutsideReferences = (
  input: LibraryBundleInput,
  linked: LinkedEntityIds,
) => {
  const baseSourceIds = selectSources(input.sources, linked.track);
  const baseCompositeIds = new Set([
    ...linked.composite,
    ...input.composites
      .filter((composite) =>
        composite.stems.some((stem) => baseSourceIds.has(stem.trackId)),
      )
      .map((composite) => composite.id),
  ]);
  const baseLoopIds = new Set(
    input.loops
      .filter((loop) =>
        isLoopOwnerIn(loop, {
          sourceIds: baseSourceIds,
          compositeIds: baseCompositeIds,
        }),
      )
      .map((loop) => loop.id),
  );
  const playlists = input.playlists.filter(
    (playlist) =>
      linked.playlist.has(playlist.id) ||
      playlist.items.some((entry) =>
        isEntryInScope(entry, baseSourceIds, baseLoopIds, baseCompositeIds),
      ),
  );
  const loopById = new Map(input.loops.map((loop) => [loop.id, loop]));
  const trackIds = new Set(linked.track);
  const compositeIds = new Set(linked.composite);
  const loopIds = new Set<string>();
  // A loop brings its owner: a track, or a composite (and so its stems).
  const addLoop = (loop: NamedLoop | undefined) => {
    if (!loop) {
      return;
    }

    loopIds.add(loop.id);
    (isCompositeLoop(loop) ? compositeIds : trackIds).add(loop.sourceId);
  };

  for (const loopId of linked.loop) {
    addLoop(loopById.get(loopId));
  }

  for (const entry of playlists.flatMap((playlist) => playlist.items)) {
    if (entry.recordingId !== undefined) {
      continue;
    }

    if (entry.kind === 'composite') {
      compositeIds.add(entry.sourceId);
    } else if (entry.kind === 'loop' && entry.loopId !== undefined) {
      addLoop(loopById.get(entry.loopId));
    } else {
      trackIds.add(entry.sourceId);
    }
  }

  for (const composite of input.composites) {
    if (compositeIds.has(composite.id)) {
      composite.stems.forEach((stem) => trackIds.add(stem.trackId));
    }
  }

  return {
    baseSourceIds,
    baseCompositeIds,
    trackIds,
    compositeIds,
    loopIds,
    playlistIds: new Set(playlists.map((playlist) => playlist.id)),
  };
};

export const selectLibraryBundleContents = (
  input: LibraryBundleInput,
  scope: LibraryBundleSelectionScope,
  options?: LibraryBundleSelectionOptions,
): LibraryBundleSelection => {
  const { tree } = input;
  const rootFolderId =
    scope.kind === 'library' ? tree.rootFolderId : scope.folderId;
  const subtree = collectSubtree(tree, rootFolderId);
  const scopedLinks = tree.fileLinks.filter((link) =>
    subtree.has(link.parentFolderId),
  );
  const linkedIds = (kind: RehearsalLibraryEntityKind) =>
    new Set(
      scopedLinks
        .filter((link) => link.entityKind === kind)
        .map((link) => link.entityId),
    );

  const expansion =
    scope.kind === 'folder' && options?.includeOutsideReferences
      ? collectOutsideReferences(input, {
          track: linkedIds('track'),
          loop: linkedIds('loop'),
          composite: linkedIds('composite'),
          playlist: linkedIds('playlist'),
        })
      : null;
  let leftOut = 0;
  const sourceIds =
    scope.kind === 'library'
      ? new Set(input.sources.map((source) => source.id))
      : selectSources(input.sources, expansion?.trackIds ?? linkedIds('track'));
  const sources = input.sources.filter((source) => sourceIds.has(source.id));

  const linkedCompositeIds = new Set([
    ...linkedIds('composite'),
    ...(expansion?.compositeIds ?? []),
  ]);
  const composites: CompositeTrack[] = [];

  for (const composite of input.composites) {
    const linked = linkedCompositeIds.has(composite.id);
    const stems = composite.stems.filter((stem) => sourceIds.has(stem.trackId));

    if (scope.kind === 'folder' && !linked && stems.length === 0) {
      continue;
    }

    if (stems.length < MIN_COMPOSITE_STEMS) {
      // Only a composite the folder holds counts as something left out.
      leftOut += linked ? 1 : 0;
      continue;
    }

    leftOut += composite.stems.length - stems.length;
    composites.push({ ...composite, stems });
  }

  const compositeIds = new Set(composites.map((composite) => composite.id));
  const owners = { sourceIds, compositeIds };

  // An owner pulled in from outside brings only the loops something refers
  // to, not every loop it owns.
  const loops = input.loops.filter(
    (loop) =>
      isLoopOwnerIn(loop, owners) &&
      (!expansion ||
        isLoopOwnerIn(loop, {
          sourceIds: expansion.baseSourceIds,
          compositeIds: expansion.baseCompositeIds,
        }) ||
        expansion.loopIds.has(loop.id)),
  );
  const linkedLoopIds = linkedIds('loop');
  leftOut += input.loops.filter(
    (loop) => linkedLoopIds.has(loop.id) && !isLoopOwnerIn(loop, owners),
  ).length;
  const loopIds = new Set(loops.map((loop) => loop.id));

  const linkedPlaylistIds = linkedIds('playlist');
  const playlists = input.playlists.filter((playlist) => {
    if (expansion) {
      return expansion.playlistIds.has(playlist.id);
    }

    return (
      scope.kind === 'library' ||
      linkedPlaylistIds.has(playlist.id) ||
      playlist.items.some((entry) =>
        isEntryInScope(entry, sourceIds, loopIds, compositeIds),
      )
    );
  });

  const linkedSheetMusicIds = linkedIds('sheet-music');
  const sheetMusic = input.sheetMusic.filter(
    ({ id }) => scope.kind === 'library' || linkedSheetMusicIds.has(id),
  );

  const selectedIds: Record<RehearsalLibraryEntityKind, Set<string>> = {
    track: sourceIds,
    loop: loopIds,
    composite: compositeIds,
    playlist: new Set(playlists.map((playlist) => playlist.id)),
    'sheet-music': new Set(sheetMusic.map(({ id }) => id)),
  };
  const fileLinks = scopedLinks.filter((link) => {
    const kept = selectedIds[link.entityKind].has(link.entityId);

    // A link to a loop or composite that was dropped is counted above.
    return kept;
  });
  const linkedAfter = new Set(
    fileLinks.map((link) => `${link.entityKind}:${link.entityId}`),
  );
  const unlinked = (
    Object.keys(selectedIds) as RehearsalLibraryEntityKind[]
  ).flatMap((kind) =>
    [...selectedIds[kind]]
      .filter((id) => !linkedAfter.has(`${kind}:${id}`))
      .map((id) => ({ kind, id })),
  );

  return {
    rootFolderId,
    folders: tree.folders.filter(
      (folder) => subtree.has(folder.id) && folder.id !== rootFolderId,
    ),
    sources,
    loops,
    playlists,
    composites,
    sheetMusic,
    fileLinks,
    // Library scope mirrors the library: it never invents links for strays.
    unlinked: scope.kind === 'library' ? [] : unlinked,
    includedOutsideItemCount: expansion
      ? sources.filter(
          (source) =>
            !expansion.baseSourceIds.has(source.id) && !source.adjustment,
        ).length +
        composites.filter(
          (composite) => !linkedIds('composite').has(composite.id),
        ).length
      : 0,
    leftOutReferenceCount:
      leftOut +
      countLeftOutPlaylistEntries(playlists, sourceIds, loopIds, compositeIds),
  };
};

export const isEntryInScope = (
  entry: Playlist['items'][number],
  sourceIds: ReadonlySet<string>,
  loopIds: ReadonlySet<string>,
  compositeIds: ReadonlySet<string>,
): boolean => {
  if (entry.recordingId !== undefined) {
    return false;
  }

  if (entry.kind === 'composite') {
    return compositeIds.has(entry.sourceId);
  }

  if (entry.kind === 'loop') {
    return entry.loopId !== undefined && loopIds.has(entry.loopId);
  }

  return sourceIds.has(entry.sourceId);
};

const countLeftOutPlaylistEntries = (
  playlists: readonly Playlist[],
  sourceIds: ReadonlySet<string>,
  loopIds: ReadonlySet<string>,
  compositeIds: ReadonlySet<string>,
): number => {
  return playlists.reduce(
    (total, playlist) =>
      total +
      playlist.items.filter(
        (entry) => !isEntryInScope(entry, sourceIds, loopIds, compositeIds),
      ).length,
    0,
  );
};
