import {
  isYouTubeSource,
  type DriveAudioSource,
  type PlayableItem,
} from '@org/audio-library-models';

import type {
  SavedRehearsalLibraryDetailMode,
  SavedRehearsalLibraryView,
} from '../../saved-rehearsal-library/detail-mode';

export const shouldRenderSavedLibraryBrowseContent = (options: {
  detailMode: SavedRehearsalLibraryDetailMode;
  isSearchPanelVisible: boolean;
  isSearchResultsVisible: boolean;
  selectedView: SavedRehearsalLibraryView;
}) => {
  if (options.detailMode !== 'browse') {
    return false;
  }

  if (!options.isSearchPanelVisible) {
    return true;
  }

  return options.isSearchResultsVisible || options.selectedView === 'files';
};

export const shouldRenderFilesExplorer = (
  selectedView: SavedRehearsalLibraryView,
) => {
  return selectedView === 'files';
};

export const shouldRenderSavedTagsList = (
  selectedView: SavedRehearsalLibraryView,
) => {
  return selectedView === 'tags';
};

// The Recordings view carries its own search, filters and sort, so the shared
// header search stays out of its way.
export const shouldRenderRecordingsView = (
  selectedView: SavedRehearsalLibraryView,
) => {
  return selectedView === 'recordings';
};

// The Composites view renders its own list from the composite store.
export const shouldRenderCompositesView = (
  selectedView: SavedRehearsalLibraryView,
) => {
  return selectedView === 'composites';
};

// The Sheet music view renders its own list from the library and the tracks.
export const shouldRenderSheetMusicView = (
  selectedView: SavedRehearsalLibraryView,
) => {
  return selectedView === 'sheet-music';
};

/**
 * The saved sources a view's list shows: YouTube videos are their own type,
 * so `YouTube` shows only them and `Tracks` everything else
 * (youtube-track-type design 1). Other views show the list unchanged.
 */
export const resolveViewSources = <
  Source extends Pick<DriveAudioSource, 'mimeType'>,
>(
  view: SavedRehearsalLibraryView,
  sources: Source[],
): Source[] => {
  if (view === 'youtube') {
    return sources.filter((source) => isYouTubeSource(source));
  }

  return view === 'tracks'
    ? sources.filter((source) => !isYouTubeSource(source))
    : sources;
};

/**
 * The heading over a view's source list, counted from what that view lists:
 * `YouTube videos` in the YouTube view, rehearsal tracks elsewhere.
 */
export const resolveSavedSourceTitle = (options: {
  allCount: number;
  formatCount: (visible: number, total: number) => string;
  isSearchResults: boolean;
  view: SavedRehearsalLibraryView;
  visibleCount: number;
}) => {
  const noun =
    options.view === 'youtube' ? 'YouTube videos' : 'rehearsal tracks';

  return options.isSearchResults
    ? `Matching saved ${noun} (${options.visibleCount})`
    : `Saved ${noun} (${options.formatCount(options.visibleCount, options.allCount)})`;
};

export const YOUTUBE_VIEW_EMPTY_MESSAGE =
  'No YouTube videos yet. Add one with “Add from YouTube” in a folder’s add menu.';

export const shouldRenderFilesLoopBuilder = (options: {
  activeLibrarySearchQuery: string | null;
  selectedTrack: PlayableItem | null;
  selectedView: SavedRehearsalLibraryView;
}) => {
  return (
    options.selectedView === 'files' &&
    !options.activeLibrarySearchQuery &&
    options.selectedTrack !== null
  );
};

// The Files explorer tree caches its own copy of each entity's fields (see
// `use-library-files.ts`), which does not refresh on a tags-only save. Row
// actions that open the tag editor must resolve the entity fresh from the
// reactive saved-library list by id rather than trust the tree's cached
// object, or the editor reopens showing stale tags.
export const resolveFreshEntityForTagEditor = <Entity extends { id: string }>(
  entities: Entity[],
  entityId: string,
): Entity | null => {
  return entities.find((entity) => entity.id === entityId) ?? null;
};

export type SearchResultCounts = {
  files: number;
  loops: number;
  playlists: number;
  tracks: number;
  /** Absent where a view lists no YouTube videos. */
  youtube?: number;
};

const SEARCH_NO_RESULTS_NOUNS: Partial<
  Record<SavedRehearsalLibraryView, string>
> = {
  files: 'files',
  loops: 'saved loops',
  playlists: 'playlists',
  tracks: 'saved tracks',
  youtube: 'YouTube videos',
};

// A search that matches nothing in Tracks, Loops or Playlists used to leave
// the area under the field blank, which reads as a screen that failed to load.
// Tags has its own empty state.
export const resolveSearchNoResultsMessage = (options: {
  query: string | null;
  resultCounts: SearchResultCounts;
  view: SavedRehearsalLibraryView;
}): string | null => {
  const noun = SEARCH_NO_RESULTS_NOUNS[options.view];
  const resultCount =
    options.view === 'tags' ||
    options.view === 'recordings' ||
    // The Composites and Sheet music views word their own no-results message.
    options.view === 'composites' ||
    options.view === 'sheet-music'
      ? 0
      : (options.resultCounts[options.view] ?? 0);

  if (!noun || !options.query || resultCount > 0) {
    return null;
  }

  return `No ${noun} match "${options.query}".`;
};
