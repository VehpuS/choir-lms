import {
  isYouTubeSource,
  type DriveAudioSource,
  type NamedLoop,
  type Playlist,
} from '@org/audio-library-models';

import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';

export type LibrarySearchEntityFilter =
  | 'all'
  | 'tracks'
  | 'loops'
  | 'playlists'
  | 'composites'
  | 'sheet-music'
  | 'youtube';

export type TagFilterMatchMode = 'all' | 'any';

export type SearchHighlightPart = {
  isHighlighted: boolean;
  text: string;
};

export const resolveHasActiveLibraryFilters = (
  entityFilter: LibrarySearchEntityFilter,
  selectedTagFilters: string[],
) => {
  return entityFilter !== 'all' || selectedTagFilters.length > 0;
};

const normalizeTagToken = (value: string) => {
  return value.trim().toLocaleLowerCase();
};

export const normalizeSelectedTags = (tags: string[]) => {
  const uniqueTags: string[] = [];
  const seenTags = new Set<string>();

  for (const tag of tags) {
    const normalizedTag = normalizeTagToken(tag);

    if (!normalizedTag || seenTags.has(normalizedTag)) {
      continue;
    }

    seenTags.add(normalizedTag);
    uniqueTags.push(normalizedTag);
  }

  return uniqueTags;
};

export const matchesSelectedTags = (options: {
  matchMode: TagFilterMatchMode;
  selectedTags: string[];
  tags: string[] | undefined;
}) => {
  if (options.selectedTags.length === 0) {
    return true;
  }

  if (!options.tags || options.tags.length === 0) {
    return false;
  }

  const entityTags = new Set(
    options.tags.map((tag) => {
      return normalizeTagToken(tag);
    }),
  );

  return options.matchMode === 'any'
    ? options.selectedTags.some((tag) => {
        return entityTags.has(tag);
      })
    : options.selectedTags.every((tag) => {
        return entityTags.has(tag);
      });
};

export const normalizeSearchQuery = (value: string) => {
  return value.trim().toLocaleLowerCase();
};

const includesNormalizedQuery = (value: string, query: string) => {
  return value.toLocaleLowerCase().includes(query);
};

/**
 * Which filter choice a saved source answers to: YouTube videos are their own
 * type (`YouTube`), every other source a track (youtube-track-type design 1).
 */
export const resolveSourceEntityType = (
  source: Pick<DriveAudioSource, 'mimeType'>,
): 'tracks' | 'youtube' => (isYouTubeSource(source) ? 'youtube' : 'tracks');

export const matchesEntityFilter = (
  entityFilter: LibrarySearchEntityFilter,
  entityType: Exclude<LibrarySearchEntityFilter, 'all'>,
) => {
  return entityFilter === 'all' || entityFilter === entityType;
};

export const resolveSearchHighlightParts = (options: {
  query: string | null;
  text: string;
}): SearchHighlightPart[] => {
  const normalizedQuery = normalizeSearchQuery(options.query ?? '');

  if (!normalizedQuery) {
    return [
      {
        isHighlighted: false,
        text: options.text,
      },
    ];
  }

  const normalizedText = options.text.toLocaleLowerCase();
  const parts: SearchHighlightPart[] = [];
  let currentIndex = 0;
  let matchIndex = normalizedText.indexOf(normalizedQuery);

  while (matchIndex !== -1) {
    if (matchIndex > currentIndex) {
      parts.push({
        isHighlighted: false,
        text: options.text.slice(currentIndex, matchIndex),
      });
    }

    const matchEndIndex = matchIndex + normalizedQuery.length;

    parts.push({
      isHighlighted: true,
      text: options.text.slice(matchIndex, matchEndIndex),
    });

    currentIndex = matchEndIndex;
    matchIndex = normalizedText.indexOf(normalizedQuery, currentIndex);
  }

  if (parts.length === 0) {
    return [
      {
        isHighlighted: false,
        text: options.text,
      },
    ];
  }

  if (currentIndex < options.text.length) {
    parts.push({
      isHighlighted: false,
      text: options.text.slice(currentIndex),
    });
  }

  return parts;
};

export const resolveActiveLibrarySearchQuery = (query: string) => {
  const nextQuery = query.trim();

  return nextQuery.length > 0 ? nextQuery : null;
};

export const filterSavedLibrarySourcesByQuery = (options: {
  activeSearchQuery: string | null;
  entityFilter: LibrarySearchEntityFilter;
  selectedTagFilters?: string[];
  sources: DriveLibrarySource[];
  tagFilterMatchMode: TagFilterMatchMode;
}) => {
  const normalizedQuery = normalizeSearchQuery(options.activeSearchQuery ?? '');
  const selectedTags = normalizeSelectedTags(options.selectedTagFilters ?? []);

  return options.sources.filter((source) => {
    // `Tracks` keeps tracks, `YouTube` keeps YouTube videos.
    if (
      !matchesEntityFilter(
        options.entityFilter,
        resolveSourceEntityType(source),
      )
    ) {
      return false;
    }

    if (!normalizedQuery) {
      return matchesSelectedTags({
        matchMode: options.tagFilterMatchMode,
        selectedTags,
        tags: source.tags,
      });
    }

    if (!includesNormalizedQuery(source.name, normalizedQuery)) {
      return false;
    }

    return matchesSelectedTags({
      matchMode: options.tagFilterMatchMode,
      selectedTags,
      tags: source.tags,
    });
  });
};

export const filterSavedLoopsByQuery = (options: {
  activeSearchQuery: string | null;
  entityFilter: LibrarySearchEntityFilter;
  loops: NamedLoop[];
  selectedTagFilters?: string[];
  sources: DriveLibrarySource[];
  tagFilterMatchMode: TagFilterMatchMode;
}) => {
  if (!matchesEntityFilter(options.entityFilter, 'loops')) {
    return [];
  }

  const normalizedQuery = normalizeSearchQuery(options.activeSearchQuery ?? '');
  const selectedTags = normalizeSelectedTags(options.selectedTagFilters ?? []);

  return options.loops.filter((loop) => {
    if (!normalizedQuery) {
      return matchesSelectedTags({
        matchMode: options.tagFilterMatchMode,
        selectedTags,
        tags: loop.tags,
      });
    }

    if (
      !includesNormalizedQuery(loop.name, normalizedQuery) &&
      !includesNormalizedQuery(loop.sourceName, normalizedQuery)
    ) {
      return false;
    }

    return matchesSelectedTags({
      matchMode: options.tagFilterMatchMode,
      selectedTags,
      tags: loop.tags,
    });
  });
};

export const filterSavedPlaylistsByQuery = (options: {
  activeSearchQuery: string | null;
  entityFilter: LibrarySearchEntityFilter;
  playlists: Playlist[];
  selectedTagFilters?: string[];
  tagFilterMatchMode: TagFilterMatchMode;
}) => {
  if (!matchesEntityFilter(options.entityFilter, 'playlists')) {
    return [];
  }

  const normalizedQuery = normalizeSearchQuery(options.activeSearchQuery ?? '');
  const selectedTags = normalizeSelectedTags(options.selectedTagFilters ?? []);

  return options.playlists.filter((playlist) => {
    if (
      normalizedQuery &&
      !includesNormalizedQuery(playlist.name, normalizedQuery)
    ) {
      return false;
    }

    return matchesSelectedTags({
      matchMode: options.tagFilterMatchMode,
      selectedTags,
      tags: playlist.tags,
    });
  });
};
