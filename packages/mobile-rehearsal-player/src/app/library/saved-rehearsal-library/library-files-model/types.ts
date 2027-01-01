import type {
  CompositeTrack,
  LibrarySheetMusic,
  NamedLoop,
  PlayableItem,
  Playlist,
  RehearsalLibraryFileLinkNode,
  RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

import type { createLoopPlayableItem } from '@org/audio-library-models';
import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import type {
  LibrarySearchEntityFilter,
  TagFilterMatchMode,
} from '../../search/utils/saved-library-search-view-model';

export type LibraryFilesSearchScope = 'all-files' | 'current-folder';

export type LibraryFilesSortMode =
  | 'date-added'
  | 'date-opened'
  | 'name'
  | 'type';

export type LibraryFilesSortDirection = 'asc' | 'desc';

export type LibraryFilesSearchOptions = {
  activeSearchQuery: string | null;
  entityFilter: LibrarySearchEntityFilter;
  openedAtByNodeKey?: Readonly<Record<string, string>>;
  searchScope: LibraryFilesSearchScope;
  selectedTagFilters: string[];
  sortDirection?: LibraryFilesSortDirection;
  sortMode?: LibraryFilesSortMode;
  tagFilterMatchMode: TagFilterMatchMode;
};

export type LibraryFilesBreadcrumb = {
  folderId: string;
  label: string;
};

export type LibraryFilesFolderRow = {
  childCount: number;
  folder: RehearsalLibraryFolderNode;
  kind: 'folder';
  label: string;
  supportingLabel: string;
};

export type LibraryFilesTrackRow = {
  fileLink: RehearsalLibraryFileLinkNode;
  isPlayable: boolean;
  kind: 'track';
  label: string;
  /** Saved loops of this track, for the shared menu's `View track loops`. */
  loopCount?: number;
  message?: string;
  source: DriveLibrarySource;
  supportingLabel: string;
};

export type LibraryFilesLoopRow = {
  fileLink: RehearsalLibraryFileLinkNode;
  kind: 'loop';
  label: string;
  loop: NamedLoop;
  message?: string;
  playableItem: ReturnType<typeof createLoopPlayableItem> | null;
  source: DriveLibrarySource | null;
  supportingLabel: string;
};

export type LibraryFilesPlaylistRow = {
  fileLink: RehearsalLibraryFileLinkNode;
  kind: 'playlist';
  label: string;
  playlist: Playlist;
  supportingLabel: string;
};

export type LibraryFilesCompositeRow = {
  composite: CompositeTrack;
  fileLink: RehearsalLibraryFileLinkNode;
  kind: 'composite';
  label: string;
  message?: string;
  /** Null when every stem is missing: the row shows but does not start. */
  playableItem: PlayableItem | null;
  supportingLabel: string;
};

/** Saved sheet music: opens in the viewer, never plays. */
export type LibraryFilesSheetMusicRow = {
  fileLink: RehearsalLibraryFileLinkNode;
  kind: 'sheet-music';
  label: string;
  sheetMusic: LibrarySheetMusic;
  supportingLabel: string;
};

export type LibraryFilesRow =
  | LibraryFilesFolderRow
  | LibraryFilesTrackRow
  | LibraryFilesLoopRow
  | LibraryFilesPlaylistRow
  | LibraryFilesCompositeRow
  | LibraryFilesSheetMusicRow;

export type LibraryFilesExplorerState = {
  breadcrumbs: LibraryFilesBreadcrumb[];
  currentFolder: RehearsalLibraryFolderNode;
  rows: LibraryFilesRow[];
};

export type LibraryFilesFolderChildCounts = {
  compositeCount: number;
  folderCount: number;
  loopCount: number;
  playlistCount: number;
  sheetMusicCount: number;
  totalCount: number;
  trackCount: number;
  unknownCount: number;
};
