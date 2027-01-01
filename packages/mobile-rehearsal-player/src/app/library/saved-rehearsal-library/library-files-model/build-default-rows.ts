import type {
  CompositeTrack,
  LibrarySheetMusic,
  NamedLoop,
  Playlist,
  RehearsalLibraryFileTree,
  RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import {
  matchesEntityFilter,
  matchesSelectedTags,
  resolveSourceEntityType,
  normalizeSelectedTags,
  type LibrarySearchEntityFilter,
  type TagFilterMatchMode,
} from '../../search/utils/saved-library-search-view-model';
import { folderContainsMatchingEntity } from './folder-contains-matching-entity';
import { buildLoopSourcesById } from './loop-sources';
import {
  buildCompositeRow,
  buildEntityNameByKey,
  buildFolderChildCounts,
  buildFolderRow,
  buildLoopRow,
  buildPlaylistRow,
  buildSheetMusicRow,
  buildTrackRow,
  countLoopsBySourceId,
  sumPlaylistDurationMs,
} from './row-builders';
import { sortRows } from './sort';
import type {
  LibraryFilesRow,
  LibraryFilesSortDirection,
  LibraryFilesSortMode,
} from './types';

export const buildDefaultRows = (options: {
  currentFolder: RehearsalLibraryFolderNode;
  entityFilter?: LibrarySearchEntityFilter;
  entityNameByKey: ReturnType<typeof buildEntityNameByKey>;
  openedAtByNodeKey?: Readonly<Record<string, string>>;
  savedComposites?: readonly CompositeTrack[];
  savedLoops: NamedLoop[];
  savedPlaylists: Playlist[];
  savedSheetMusic?: readonly LibrarySheetMusic[];
  savedSources: DriveLibrarySource[];
  selectedTagFilters?: string[];
  sortDirection?: LibraryFilesSortDirection;
  sortMode?: LibraryFilesSortMode;
  tagFilterMatchMode?: TagFilterMatchMode;
  tree: RehearsalLibraryFileTree;
}) => {
  const entityFilter = options.entityFilter ?? 'all';
  const selectedTags = normalizeSelectedTags(options.selectedTagFilters ?? []);
  const tagFilterMatchMode = options.tagFilterMatchMode ?? 'all';
  const hasActiveFilter = entityFilter !== 'all' || selectedTags.length > 0;
  const savedSourcesById = new Map(
    options.savedSources.map((source) => {
      return [source.id, source] as const;
    }),
  );
  const loopSourcesById = buildLoopSourcesById(
    options.savedSources,
    options.savedComposites,
  );
  const savedLoopsById = new Map(
    options.savedLoops.map((loop) => {
      return [loop.id, loop] as const;
    }),
  );
  const savedPlaylistsById = new Map(
    options.savedPlaylists.map((playlist) => {
      return [playlist.id, playlist] as const;
    }),
  );
  const savedCompositesById = new Map(
    (options.savedComposites ?? []).map((composite) => {
      return [composite.id, composite] as const;
    }),
  );
  const savedSheetMusicById = new Map(
    (options.savedSheetMusic ?? []).map((sheetMusic) => {
      return [sheetMusic.id, sheetMusic] as const;
    }),
  );
  const loopCountBySourceId = countLoopsBySourceId(options.savedLoops);
  const childFolders = options.tree.folders
    .filter((folder) => {
      return folder.parentFolderId === options.currentFolder.id;
    })
    .filter((folder) => {
      if (!hasActiveFilter) {
        return true;
      }

      if (
        selectedTags.length > 0 &&
        matchesSelectedTags({
          matchMode: tagFilterMatchMode,
          selectedTags,
          tags: folder.tags,
        })
      ) {
        return true;
      }

      return folderContainsMatchingEntity({
        entityFilter,
        folderId: folder.id,
        matchMode: tagFilterMatchMode,
        savedCompositesById,
        savedLoopsById,
        savedPlaylistsById,
        savedSheetMusicById,
        savedSourcesById,
        selectedTags,
        tree: options.tree,
      });
    })
    .map((folder) => {
      return buildFolderRow({
        childCounts: buildFolderChildCounts({
          folderId: folder.id,
          tree: options.tree,
        }),
        folder,
      });
    });
  const entityRows = options.tree.fileLinks.flatMap((fileLink) => {
    if (fileLink.parentFolderId !== options.currentFolder.id) {
      return [] as LibraryFilesRow[];
    }

    if (fileLink.entityKind === 'track') {
      const source = savedSourcesById.get(fileLink.entityId);

      if (
        !source ||
        (hasActiveFilter &&
          !matchesEntityFilter(
            entityFilter,
            resolveSourceEntityType(source),
          )) ||
        (hasActiveFilter &&
          !matchesSelectedTags({
            matchMode: tagFilterMatchMode,
            selectedTags,
            tags: source.tags,
          }))
      ) {
        return [] as LibraryFilesRow[];
      }

      return [
        buildTrackRow({
          entityNameByKey: options.entityNameByKey,
          fileLink,
          loopCount: loopCountBySourceId.get(source.id) ?? 0,
          source,
        }),
      ];
    }

    if (fileLink.entityKind === 'loop') {
      if (hasActiveFilter && !matchesEntityFilter(entityFilter, 'loops')) {
        return [] as LibraryFilesRow[];
      }

      const loop = savedLoopsById.get(fileLink.entityId);

      if (
        !loop ||
        (hasActiveFilter &&
          !matchesSelectedTags({
            matchMode: tagFilterMatchMode,
            selectedTags,
            tags: loop.tags,
          }))
      ) {
        return [] as LibraryFilesRow[];
      }

      return [
        buildLoopRow({
          entityNameByKey: options.entityNameByKey,
          fileLink,
          loop,
          source: loopSourcesById.get(loop.sourceId) ?? null,
        }),
      ];
    }

    if (fileLink.entityKind === 'composite') {
      const composite = savedCompositesById.get(fileLink.entityId);

      // Composites carry no tags: a tag filter hides them, the `Composites`
      // type choice shows them (12.14).
      if (
        !composite ||
        (hasActiveFilter &&
          (selectedTags.length > 0 ||
            !matchesEntityFilter(entityFilter, 'composites')))
      ) {
        return [] as LibraryFilesRow[];
      }

      return [
        buildCompositeRow({
          composite,
          entityNameByKey: options.entityNameByKey,
          fileLink,
          savedSources: options.savedSources,
        }),
      ];
    }

    if (fileLink.entityKind === 'sheet-music') {
      const sheetMusic = savedSheetMusicById.get(fileLink.entityId);

      // Saved sheet music carries no tags either, so a tag filter hides it.
      if (
        !sheetMusic ||
        selectedTags.length > 0 ||
        !matchesEntityFilter(entityFilter, 'sheet-music')
      ) {
        return [] as LibraryFilesRow[];
      }

      return [
        buildSheetMusicRow({
          entityNameByKey: options.entityNameByKey,
          fileLink,
          sheetMusic,
        }),
      ];
    }

    if (hasActiveFilter && !matchesEntityFilter(entityFilter, 'playlists')) {
      return [] as LibraryFilesRow[];
    }

    const playlist = savedPlaylistsById.get(fileLink.entityId);

    if (
      !playlist ||
      (hasActiveFilter &&
        !matchesSelectedTags({
          matchMode: tagFilterMatchMode,
          selectedTags,
          tags: playlist.tags,
        }))
    ) {
      return [] as LibraryFilesRow[];
    }

    return [
      buildPlaylistRow({
        entityNameByKey: options.entityNameByKey,
        fileLink,
        playlist,
        totalDurationMs: sumPlaylistDurationMs({
          loopsById: savedLoopsById,
          playlist,
          sourcesById: savedSourcesById,
        }),
      }),
    ];
  });

  return sortRows({
    openedAtByNodeKey: options.openedAtByNodeKey,
    rows: [...childFolders, ...entityRows],
    sortDirection: options.sortDirection,
    sortMode: options.sortMode,
  });
};
