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
  normalizeSearchQuery,
  normalizeSelectedTags,
} from '../../search/utils/saved-library-search-view-model';
import { compositeMatchesQuery } from '../../composite/list/composites-library-model';
import { buildLoopSourcesById } from './loop-sources';
import { buildScopedFolderIds, prefixContainingPath } from './pathing';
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
import type { LibraryFilesRow, LibraryFilesSearchOptions } from './types';

const normalizeName = (value: string) => {
  return value.toLocaleLowerCase();
};

const matchesSearchText = (
  normalizedQuery: string,
  values: Array<string | undefined>,
) => {
  if (!normalizedQuery) {
    return true;
  }

  return values.some((value) => {
    return value ? normalizeName(value).includes(normalizedQuery) : false;
  });
};

export const buildSearchRows = (options: {
  currentFolder: RehearsalLibraryFolderNode;
  entityNameByKey: ReturnType<typeof buildEntityNameByKey>;
  foldersById: ReadonlyMap<string, RehearsalLibraryFolderNode>;
  savedComposites?: readonly CompositeTrack[];
  savedLoops: NamedLoop[];
  savedPlaylists: Playlist[];
  savedSheetMusic?: readonly LibrarySheetMusic[];
  savedSources: DriveLibrarySource[];
  searchOptions: LibraryFilesSearchOptions;
  tree: RehearsalLibraryFileTree;
}) => {
  const normalizedQuery = normalizeSearchQuery(
    options.searchOptions.activeSearchQuery ?? '',
  );
  const selectedTags = normalizeSelectedTags(
    options.searchOptions.selectedTagFilters,
  );
  const scopedFolderIds = buildScopedFolderIds({
    currentFolder: options.currentFolder,
    searchScope: options.searchOptions.searchScope,
    tree: options.tree,
  });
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

  const folderRows =
    options.searchOptions.entityFilter === 'all'
      ? options.tree.folders.flatMap((folder) => {
          if (
            folder.id === options.currentFolder.id ||
            !scopedFolderIds.has(folder.id) ||
            !matchesSearchText(normalizedQuery, [folder.name]) ||
            !matchesSelectedTags({
              matchMode: options.searchOptions.tagFilterMatchMode,
              selectedTags,
              tags: folder.tags,
            })
          ) {
            return [] as LibraryFilesRow[];
          }

          const row = buildFolderRow({
            childCounts: buildFolderChildCounts({
              folderId: folder.id,
              tree: options.tree,
            }),
            folder,
          });

          return [
            {
              ...row,
              supportingLabel: prefixContainingPath({
                currentFolderId: options.currentFolder.id,
                foldersById: options.foldersById,
                parentFolderId: folder.parentFolderId,
                supportingLabel: row.supportingLabel,
              }),
            },
          ];
        })
      : [];

  const entityRows = options.tree.fileLinks.flatMap((fileLink) => {
    if (!scopedFolderIds.has(fileLink.parentFolderId)) {
      return [] as LibraryFilesRow[];
    }

    if (fileLink.entityKind === 'track') {
      const source = savedSourcesById.get(fileLink.entityId);

      if (
        !source ||
        !matchesEntityFilter(
          options.searchOptions.entityFilter,
          resolveSourceEntityType(source),
        ) ||
        !matchesSelectedTags({
          matchMode: options.searchOptions.tagFilterMatchMode,
          selectedTags,
          tags: source.tags,
        })
      ) {
        return [] as LibraryFilesRow[];
      }

      const row = buildTrackRow({
        entityNameByKey: options.entityNameByKey,
        fileLink,
        loopCount: loopCountBySourceId.get(source.id) ?? 0,
        source,
      });

      if (!matchesSearchText(normalizedQuery, [row.label, source.name])) {
        return [] as LibraryFilesRow[];
      }

      return [
        {
          ...row,
          supportingLabel: prefixContainingPath({
            currentFolderId: options.currentFolder.id,
            foldersById: options.foldersById,
            parentFolderId: fileLink.parentFolderId,
            supportingLabel: row.supportingLabel,
          }),
        },
      ];
    }

    if (fileLink.entityKind === 'loop') {
      if (!matchesEntityFilter(options.searchOptions.entityFilter, 'loops')) {
        return [] as LibraryFilesRow[];
      }

      const loop = savedLoopsById.get(fileLink.entityId);
      const source = loop ? (loopSourcesById.get(loop.sourceId) ?? null) : null;

      if (
        !loop ||
        !matchesSelectedTags({
          matchMode: options.searchOptions.tagFilterMatchMode,
          selectedTags,
          tags: loop.tags,
        })
      ) {
        return [] as LibraryFilesRow[];
      }

      const row = buildLoopRow({
        entityNameByKey: options.entityNameByKey,
        fileLink,
        loop,
        source,
      });

      if (
        !matchesSearchText(normalizedQuery, [
          row.label,
          loop.name,
          loop.sourceName,
        ])
      ) {
        return [] as LibraryFilesRow[];
      }

      return [
        {
          ...row,
          supportingLabel: prefixContainingPath({
            currentFolderId: options.currentFolder.id,
            foldersById: options.foldersById,
            parentFolderId: fileLink.parentFolderId,
            supportingLabel: row.supportingLabel,
          }),
        },
      ];
    }

    if (fileLink.entityKind === 'composite') {
      // Composites carry no tags, so a tag filter hides them; the `Composites`
      // entity choice (12.14) shows only them. The query matches the name or
      // a stem name.
      const composite = savedCompositesById.get(fileLink.entityId);

      if (
        !composite ||
        !matchesEntityFilter(
          options.searchOptions.entityFilter,
          'composites',
        ) ||
        selectedTags.length > 0
      ) {
        return [] as LibraryFilesRow[];
      }

      const row = buildCompositeRow({
        composite,
        entityNameByKey: options.entityNameByKey,
        fileLink,
        savedSources: options.savedSources,
      });

      if (!compositeMatchesQuery(composite, normalizedQuery)) {
        return [] as LibraryFilesRow[];
      }

      return [
        {
          ...row,
          supportingLabel: prefixContainingPath({
            currentFolderId: options.currentFolder.id,
            foldersById: options.foldersById,
            parentFolderId: fileLink.parentFolderId,
            supportingLabel: row.supportingLabel,
          }),
        },
      ];
    }

    if (fileLink.entityKind === 'sheet-music') {
      const sheetMusic = savedSheetMusicById.get(fileLink.entityId);

      // Saved sheet music carries no tags either, so a tag filter hides it.
      if (
        !sheetMusic ||
        selectedTags.length > 0 ||
        !matchesEntityFilter(options.searchOptions.entityFilter, 'sheet-music')
      ) {
        return [] as LibraryFilesRow[];
      }

      const row = buildSheetMusicRow({
        entityNameByKey: options.entityNameByKey,
        fileLink,
        sheetMusic,
      });

      if (
        !matchesSearchText(normalizedQuery, [
          row.label,
          sheetMusic.source.label,
        ])
      ) {
        return [] as LibraryFilesRow[];
      }

      return [
        {
          ...row,
          supportingLabel: prefixContainingPath({
            currentFolderId: options.currentFolder.id,
            foldersById: options.foldersById,
            parentFolderId: fileLink.parentFolderId,
            supportingLabel: row.supportingLabel,
          }),
        },
      ];
    }

    if (!matchesEntityFilter(options.searchOptions.entityFilter, 'playlists')) {
      return [] as LibraryFilesRow[];
    }

    const playlist = savedPlaylistsById.get(fileLink.entityId);

    if (
      !playlist ||
      !matchesSelectedTags({
        matchMode: options.searchOptions.tagFilterMatchMode,
        selectedTags,
        tags: playlist.tags,
      })
    ) {
      return [] as LibraryFilesRow[];
    }

    const row = buildPlaylistRow({
      entityNameByKey: options.entityNameByKey,
      fileLink,
      playlist,
      totalDurationMs: sumPlaylistDurationMs({
        loopsById: savedLoopsById,
        playlist,
        sourcesById: savedSourcesById,
      }),
    });

    if (!matchesSearchText(normalizedQuery, [row.label, playlist.name])) {
      return [] as LibraryFilesRow[];
    }

    return [
      {
        ...row,
        supportingLabel: prefixContainingPath({
          currentFolderId: options.currentFolder.id,
          foldersById: options.foldersById,
          parentFolderId: fileLink.parentFolderId,
          supportingLabel: row.supportingLabel,
        }),
      },
    ];
  });

  return sortRows({
    openedAtByNodeKey: options.searchOptions.openedAtByNodeKey,
    rows: [...folderRows, ...entityRows],
    sortDirection: options.searchOptions.sortDirection,
    sortMode: options.searchOptions.sortMode,
  });
};
