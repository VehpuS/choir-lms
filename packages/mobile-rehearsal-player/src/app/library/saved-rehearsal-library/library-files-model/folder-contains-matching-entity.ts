import type {
  NamedLoop,
  Playlist,
  RehearsalLibraryFileTree,
} from '@org/audio-library-models';
import { resolveRehearsalLibraryFolderSubtreeIds } from '@org/audio-library-runtime';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import {
  matchesEntityFilter,
  matchesSelectedTags,
  resolveSourceEntityType,
  type LibrarySearchEntityFilter,
  type TagFilterMatchMode,
} from '../../search/utils/saved-library-search-view-model';

export const folderContainsMatchingEntity = (options: {
  entityFilter: LibrarySearchEntityFilter;
  folderId: string;
  matchMode: TagFilterMatchMode;
  /** Composites match only an unfiltered folder (no tags, no filter choice yet). */
  savedCompositesById?: ReadonlyMap<string, unknown>;
  savedLoopsById: ReadonlyMap<string, NamedLoop>;
  savedPlaylistsById: ReadonlyMap<string, Playlist>;
  savedSheetMusicById?: ReadonlyMap<string, unknown>;
  savedSourcesById: ReadonlyMap<string, DriveLibrarySource>;
  selectedTags: string[];
  tree: RehearsalLibraryFileTree;
}) => {
  const subtreeFolderIds = resolveRehearsalLibraryFolderSubtreeIds(
    options.folderId,
    options.tree.folders,
  );

  return options.tree.fileLinks.some((fileLink) => {
    if (!subtreeFolderIds.has(fileLink.parentFolderId)) {
      return false;
    }

    if (fileLink.entityKind === 'track') {
      const source = options.savedSourcesById.get(fileLink.entityId);

      return (
        !!source &&
        matchesEntityFilter(
          options.entityFilter,
          resolveSourceEntityType(source),
        ) &&
        matchesSelectedTags({
          matchMode: options.matchMode,
          selectedTags: options.selectedTags,
          tags: source.tags,
        })
      );
    }

    if (fileLink.entityKind === 'loop') {
      if (!matchesEntityFilter(options.entityFilter, 'loops')) {
        return false;
      }

      const loop = options.savedLoopsById.get(fileLink.entityId);

      return (
        !!loop &&
        matchesSelectedTags({
          matchMode: options.matchMode,
          selectedTags: options.selectedTags,
          tags: loop.tags,
        })
      );
    }

    if (fileLink.entityKind === 'composite') {
      return (
        matchesEntityFilter(options.entityFilter, 'composites') &&
        options.selectedTags.length === 0 &&
        !!options.savedCompositesById?.has(fileLink.entityId)
      );
    }

    if (fileLink.entityKind === 'sheet-music') {
      return (
        matchesEntityFilter(options.entityFilter, 'sheet-music') &&
        options.selectedTags.length === 0 &&
        !!options.savedSheetMusicById?.has(fileLink.entityId)
      );
    }

    if (!matchesEntityFilter(options.entityFilter, 'playlists')) {
      return false;
    }

    const playlist = options.savedPlaylistsById.get(fileLink.entityId);

    return (
      !!playlist &&
      matchesSelectedTags({
        matchMode: options.matchMode,
        selectedTags: options.selectedTags,
        tags: playlist.tags,
      })
    );
  });
};
