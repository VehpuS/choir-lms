import {
  getSourceCapabilities,
  type DriveAudioSource,
  type PlayableItem,
} from '@org/audio-library-models';

// Outside the Library (Recents, Up next, the playback sheet) an item's menu
// offers the same item actions as in the Library (task 8.26). The flows they
// open (playlist picker, tag editor, loop views, removal confirmation) live in
// the Library section, so a menu asks for them over this small channel instead
// of owning copies.
export type SavedItemRequestAction =
  | 'add-marker-here'
  | 'add-recording-to-playlist'
  | 'add-to-playlist'
  | 'composite-add-to-playlist'
  | 'composite-sheet-music'
  | 'edit-intro'
  | 'edit-loop'
  | 'edit-lyrics'
  | 'edit-tags'
  | 'keep-offline'
  | 'make-loop'
  | 'markers'
  | 'original-recording'
  | 'recordings'
  | 'remove-from-library'
  | 'remove-offline'
  | 'sheet-music'
  | 'view-track-loops';

/** Playlist actions: Recents' playlist rows reuse the saved playlist menu. */
export type SavedPlaylistRequestAction =
  | 'playlist-add-items'
  | 'playlist-edit-tags'
  | 'playlist-remove';

export type SavedPlaylistRequest = {
  action: SavedPlaylistRequestAction;
  /** The playlist's id. */
  id: string;
  kind: 'playlist';
};

export type SavedItemRequest = {
  action: SavedItemRequestAction;
  /**
   * The loop's id for a loop, the track's source id for a track, the composite's
   * id for a `composite-*` action (its `kind` is then unused); for
   * `add-recording-to-playlist`, the recording's id (with kind `track`).
   */
  id: string;
  kind: 'loop' | 'track';
  /** `add-marker-here` only: where to add (a waveform press); else the playhead. */
  positionMs?: number;
  /** `markers` only: the flag whose row actions to open straight away. */
  markerKey?: string;
};

/** Everything a menu can ask the Library for over this channel. */
export type SavedLibraryRequest = SavedItemRequest | SavedPlaylistRequest;

type Listener = (request: SavedLibraryRequest) => void;

const listeners = new Set<Listener>();

export const ADD_LYRICS_LABEL = 'Lyrics';
export const EDIT_LYRICS_LABEL = 'Edit lyrics';
export const SHEET_MUSIC_LABEL = 'Sheet music';
export const ORIGINAL_RECORDING_LABEL = 'Original recording';
export const MARKERS_LABEL = 'Markers';
export const INTRO_LABEL = 'Intro';
export const KEEP_OFFLINE_LABEL = 'Keep offline';
export const REMOVE_OFFLINE_LABEL = 'Remove from offline';
export const DOWNLOADING_OFFLINE_LABEL = 'Downloading…';
export const WAITING_OFFLINE_LABEL = 'Waiting to download';
export const ADD_MARKER_HERE_LABEL = 'Add marker here';

export const requestSavedItemAction = (request: SavedLibraryRequest) => {
  listeners.forEach((listener) => {
    listener(request);
  });
};

export const subscribeToSavedItemRequests = (listener: Listener) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export type SavedItemShortcut = {
  id: string;
  label: string;
  request: SavedItemRequest;
  tone?: 'destructive';
};

/**
 * The item actions a menu outside the Library offers for a playable item, in
 * the Library menu's order. Nothing is offered while the item's track or loop
 * is not saved, since each of these acts on a saved entity. A loop item is
 * identified by its loop, anything else by its track.
 */
export const resolveSavedItemShortcuts = (options: {
  /** Whether the item's owning track has lyrics: the entry reads `Edit lyrics`. */
  hasLyrics: boolean;
  isSaved: boolean;
  /** The item's track, when known: a YouTube track has no `Intro` (design 8). */
  item: Pick<PlayableItem, 'kind' | 'loopId' | 'sourceId'> & {
    source?: Pick<DriveAudioSource, 'mimeType'>;
  };
}): SavedItemShortcut[] => {
  const { isSaved, item } = options;
  const canSetIntro = item.source
    ? getSourceCapabilities(item.source).intro.supported
    : true;

  // A composite is not a saved track; what it offers is read from its stems.
  if (item.kind === 'composite') {
    return [
      {
        id: 'add-to-playlist',
        label: 'Add to playlist',
        request: {
          action: 'composite-add-to-playlist',
          id: item.sourceId,
          kind: 'track',
        },
      },
      {
        id: 'edit-lyrics',
        label: options.hasLyrics ? EDIT_LYRICS_LABEL : ADD_LYRICS_LABEL,
        request: { action: 'edit-lyrics', id: item.sourceId, kind: 'track' },
      },
      {
        id: 'sheet-music',
        label: SHEET_MUSIC_LABEL,
        request: {
          action: 'composite-sheet-music',
          id: item.sourceId,
          kind: 'track',
        },
      },
    ];
  }

  if (!isSaved) {
    return [];
  }

  const isLoop = item.kind === 'loop' && item.loopId !== undefined;
  const kind = isLoop ? 'loop' : 'track';
  const id = isLoop ? (item.loopId ?? item.sourceId) : item.sourceId;
  const shortcuts: SavedItemShortcut[] = [
    {
      id: 'add-to-playlist',
      label: 'Add to playlist',
      request: { action: 'add-to-playlist', id, kind },
    },
    {
      id: 'edit-tags',
      label: 'Edit tags',
      request: { action: 'edit-tags', id, kind },
    },
    {
      id: 'edit-lyrics',
      label: options.hasLyrics ? EDIT_LYRICS_LABEL : ADD_LYRICS_LABEL,
      request: { action: 'edit-lyrics', id, kind },
    },
    {
      id: 'sheet-music',
      label: SHEET_MUSIC_LABEL,
      request: { action: 'sheet-music', id, kind },
    },
    {
      id: 'original-recording',
      label: ORIGINAL_RECORDING_LABEL,
      request: { action: 'original-recording', id, kind },
    },
    {
      id: 'markers',
      label: MARKERS_LABEL,
      request: { action: 'markers', id, kind },
    },
  ];

  if (canSetIntro) {
    shortcuts.push({
      id: 'intro',
      label: INTRO_LABEL,
      request: { action: 'edit-intro', id, kind },
    });
  }

  shortcuts.push(
    isLoop
      ? {
          id: 'edit-loop',
          label: 'Edit loop',
          request: { action: 'edit-loop', id, kind },
        }
      : {
          id: 'make-loop',
          label: 'Make loop',
          request: { action: 'make-loop', id, kind },
        },
  );

  if (!isLoop) {
    shortcuts.push({
      id: 'view-track-loops',
      label: 'View track loops',
      request: { action: 'view-track-loops', id, kind },
    });
  }

  shortcuts.push({
    id: 'remove-from-library',
    label: 'Remove from library',
    request: { action: 'remove-from-library', id, kind },
    tone: 'destructive',
  });

  return shortcuts;
};
