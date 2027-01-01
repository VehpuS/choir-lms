export type SavedRehearsalLibraryDetailMode =
  | 'browse'
  | 'playlist-detail'
  | 'tag-detail'
  | 'track-loop-detail';

export type SavedRehearsalLibraryView =
  | 'files'
  | 'tracks'
  | 'sheet-music'
  | 'loops'
  | 'playlists'
  | 'composites'
  | 'youtube'
  | 'recordings'
  | 'tags';

export type SavedRehearsalLibraryViewOption = {
  label: string;
  value: SavedRehearsalLibraryView;
};

export type SavedRehearsalLibraryVisibleSections = {
  /**
   * Whether the Saved loops heading/status/list render inside the mounted
   * loop section. Kept separate from `showLoopSection` so a view can still
   * mount the loop section (hosting the loop-builder modal for track-row
   * `Make loop`) while hiding its browse list, as the Tracks view does.
   */
  showLoopBrowseList: boolean;
  showLoopSection: boolean;
  showPlaylistCards: boolean;
  showPlaylistSection: boolean;
  showSourceGroup: boolean;
};

type SavedRehearsalLibraryViewCopy = {
  body: string;
  eyebrow: string;
  title: string;
};

export const SAVED_REHEARSAL_LIBRARY_VIEW_OPTIONS: readonly SavedRehearsalLibraryViewOption[] =
  [
    { label: 'Files', value: 'files' },
    { label: 'Tracks', value: 'tracks' },
    { label: 'Sheet music', value: 'sheet-music' },
    { label: 'Loops', value: 'loops' },
    { label: 'Playlists', value: 'playlists' },
    { label: 'Composites', value: 'composites' },
    { label: 'YouTube', value: 'youtube' },
    { label: 'Recordings', value: 'recordings' },
    { label: 'Tags', value: 'tags' },
  ];

const SAVED_REHEARSAL_LIBRARY_VIEW_COPY: Record<
  SavedRehearsalLibraryView,
  SavedRehearsalLibraryViewCopy
> = {
  files: {
    body: 'Manage saved items and folders across tracks, loops, and playlists.',
    eyebrow: 'Library',
    title: 'Files',
  },
  loops: {
    body: 'Jump straight into saved practice segments and loop playback.',
    eyebrow: 'Library',
    title: 'Loops',
  },
  playlists: {
    body: 'Open, create, and manage saved rehearsal playlists in one place.',
    eyebrow: 'Library',
    title: 'Playlists',
  },
  composites: {
    body: 'Mix several tracks as stems, with a volume, mute and solo for each part.',
    eyebrow: 'Library',
    title: 'Composites',
  },
  youtube: {
    body: 'YouTube videos saved to the library, played in YouTube’s own player.',
    eyebrow: 'Library',
    title: 'YouTube',
  },
  'sheet-music': {
    body: 'Scores saved in the library or linked on tracks, opened with the piano and pitch detection.',
    eyebrow: 'Library',
    title: 'Sheet music',
  },
  recordings: {
    body: 'Every recording on this device, with search, filters, and sorting.',
    eyebrow: 'Library',
    title: 'Recordings',
  },
  tags: {
    body: 'Browse every tag in use across your saved library, with usage counts, sorting, and search.',
    eyebrow: 'Library',
    title: 'Tags',
  },
  tracks: {
    body: 'Browse saved tracks, with track-linked loops one tap away via "View track loops".',
    eyebrow: 'Library',
    title: 'Tracks',
  },
};

const SAVED_REHEARSAL_LIBRARY_VISIBLE_SECTIONS: Record<
  SavedRehearsalLibraryView,
  SavedRehearsalLibraryVisibleSections
> = {
  files: {
    showLoopBrowseList: true,
    showLoopSection: true,
    showPlaylistCards: true,
    showPlaylistSection: true,
    showSourceGroup: true,
  },
  loops: {
    showLoopBrowseList: true,
    showLoopSection: true,
    showPlaylistCards: false,
    showPlaylistSection: false,
    showSourceGroup: false,
  },
  playlists: {
    showLoopBrowseList: false,
    showLoopSection: false,
    showPlaylistCards: true,
    showPlaylistSection: true,
    showSourceGroup: false,
  },
  composites: {
    // The Composites view renders its own list (composite-tracks 7.1), so
    // none of the shared browse lists show for it. The loop section stays
    // mounted, as for Tracks, so a composite row's `Make loop` has the
    // loop-builder modal to render into (composite-loops-and-markers 4.1).
    showLoopBrowseList: false,
    showLoopSection: true,
    showPlaylistCards: false,
    showPlaylistSection: false,
    showSourceGroup: false,
  },
  youtube: {
    // YouTube videos are saved sources, so this view lists them with the
    // Tracks view's list, which shows every other source (youtube-track-type
    // design 1). The loop section stays mounted for a row's `Make loop`.
    showLoopBrowseList: false,
    showLoopSection: true,
    showPlaylistCards: false,
    showPlaylistSection: false,
    showSourceGroup: true,
  },
  'sheet-music': {
    // The Sheet music view renders its own list (sheet-music-library 3.2).
    showLoopBrowseList: false,
    showLoopSection: false,
    showPlaylistCards: false,
    showPlaylistSection: false,
    showSourceGroup: false,
  },
  recordings: {
    // The Recordings view renders its own list (rehearsal-recording 8.2), so
    // none of the shared browse sections mount for it.
    showLoopBrowseList: false,
    showLoopSection: false,
    showPlaylistCards: false,
    showPlaylistSection: false,
    showSourceGroup: false,
  },
  tags: {
    // Stub for 2.3.1: the Tags view's own list renders separately (task
    // 2.3.2), so none of the shared browse sections mount for this view.
    showLoopBrowseList: false,
    showLoopSection: false,
    showPlaylistCards: false,
    showPlaylistSection: false,
    showSourceGroup: false,
  },
  tracks: {
    // Tracks stays mounted (showLoopSection) so track-row `Make loop` still
    // has the loop-builder modal to render into, but its browse list is
    // hidden: this view shows saved tracks only (task 2.9.5).
    showLoopBrowseList: false,
    showLoopSection: true,
    showPlaylistCards: false,
    showPlaylistSection: false,
    showSourceGroup: true,
  },
};

export const resolveSavedRehearsalLibraryDetailMode = (options: {
  isPlaylistDetailVisible: boolean;
  isTagDetailVisible: boolean;
  selectedLoopViewSourceId: string | null;
}): SavedRehearsalLibraryDetailMode => {
  if (options.isPlaylistDetailVisible) {
    return 'playlist-detail';
  }

  if (options.isTagDetailVisible) {
    return 'tag-detail';
  }

  if (options.selectedLoopViewSourceId !== null) {
    return 'track-loop-detail';
  }

  return 'browse';
};

export const resolveSavedRehearsalLibraryViewCopy = (
  view: SavedRehearsalLibraryView,
): SavedRehearsalLibraryViewCopy => {
  return SAVED_REHEARSAL_LIBRARY_VIEW_COPY[view];
};

export const resolveSavedRehearsalLibraryVisibleSections = (
  view: SavedRehearsalLibraryView,
): SavedRehearsalLibraryVisibleSections => {
  return SAVED_REHEARSAL_LIBRARY_VISIBLE_SECTIONS[view];
};
