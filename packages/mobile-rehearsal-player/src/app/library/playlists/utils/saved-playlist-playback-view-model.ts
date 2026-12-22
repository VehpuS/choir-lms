import type {
  CompositeTrack,
  DriveAudioSource,
  NamedLoop,
  PlayableItem,
  Playlist,
  Recording,
  RehearsalQueueMode,
  RepeatMode,
} from '@org/audio-library-models';
import {
  createPlaybackQueue,
  resolveNextQueueIndex,
  resolvePlaylistItems,
  resolvePreviousQueueIndex,
  type PlaybackQueue,
} from '@org/audio-library-runtime';

import { getCompositesSnapshot } from '../../composite/store/composite-store-instance';
import { getRecordingsSnapshot } from '../../recording/recordings-store-instance';
import type { SavedTrackPlaybackState } from '../../playback/utils/saved-track-playback-view-model';
export {
  canShowQueuePlaylistActions,
  canUpdateQueuePlaylist,
  createTransientPlaybackSession,
  createTransientPlaybackSessionFromItems,
  isTransientQueueSession,
} from './transient-queue-session';
export {
  movePlaylistPlaybackQueueItem,
  movePlaylistPlaybackQueueItemToEnd,
  movePlaylistPlaybackQueueItemToStart,
  queuePlayableItemAsNext,
  queuePlayableItemAsUpNext,
  queuePlayableItemDuringPlayback,
  queuePlayableItemsAsNext,
  queuePlayableItemsAsUpNext,
  queuePlayableItemsDuringPlayback,
  removePlaylistPlaybackQueueItem,
  selectPlaylistPlaybackQueueItem,
} from './playlist-playback-queue-state';
import { isolateBidi } from '../../../utils/bidi-isolate';

export type PlaylistPlaybackActionCopy = {
  disabled: boolean;
  label: string;
};

export type PlaylistDetailHeaderPlaybackAction = {
  accessibilityLabel: string;
  disabled: boolean;
  onPress: () => void;
};

export type PlaylistPlaybackIssue = {
  message: string;
  playlistId: string;
  title: string;
};

export type PlaylistPlaybackSession = {
  currentIndex: number;
  hasCompleted: boolean;
  playlistId: string;
  playlistName: string;
  queue: PlaybackQueue;
  requestedItemCount: number;
  // Transient queues have no saved playlist to rebuild their order from, so
  // shuffling one keeps the pre-shuffle order here for turning shuffle off.
  unshuffledItems?: PlayableItem[];
};

type BuildPlaylistPlaybackSessionOptions = {
  loops: NamedLoop[];
  mode: RehearsalQueueMode;
  playlist: Playlist;
  random?: () => number;
  /** Defaults to the recordings snapshot; recording entries resolve against it. */
  recordings?: readonly Recording[];
  /** Defaults to the composites snapshot; composite entries resolve against it. */
  composites?: readonly CompositeTrack[];
  repeatMode: RepeatMode;
  sources: DriveAudioSource[];
  startEntryId?: string;
};

const ORDERED_BUTTON_LABEL = 'Play ordered';
const SHUFFLE_BUTTON_LABEL = 'Shuffle play';

export const getBaseActionLabel = (mode: RehearsalQueueMode) => {
  return mode === 'ordered' ? ORDERED_BUTTON_LABEL : SHUFFLE_BUTTON_LABEL;
};

export const PLAYLIST_REPEAT_MODES: RepeatMode[] = ['off', 'one', 'all'];

export const getPlaylistQueueModeLabel = (mode: RehearsalQueueMode) => {
  return mode === 'ordered' ? 'Ordered' : 'Shuffle';
};

export const getPlaylistRepeatModeLabel = (repeatMode: RepeatMode) => {
  if (repeatMode === 'one') {
    return 'Repeat one';
  }

  if (repeatMode === 'all') {
    return 'Repeat all';
  }

  return 'Repeat off';
};

export const getPlaylistPlaybackCurrentItem = (
  session: PlaylistPlaybackSession,
) => {
  return session.queue.items[session.currentIndex] ?? null;
};

export const getPlaylistPlaybackSessionSummary = (
  session: PlaylistPlaybackSession,
) => {
  const itemCount = session.queue.items.length;
  const itemPosition = Math.min(session.currentIndex + 1, itemCount);
  const unavailableItemCount = Math.max(
    0,
    session.requestedItemCount - itemCount,
  );
  const unavailableSummary =
    unavailableItemCount > 0 ? ` • ${unavailableItemCount} unavailable` : '';
  const sessionLabel = session.hasCompleted
    ? 'Finished session'
    : 'Active session';

  return `${sessionLabel} • ${isolateBidi(session.playlistName)} • item ${itemPosition} of ${itemCount} • ${getPlaylistQueueModeLabel(session.queue.mode)} • ${getPlaylistRepeatModeLabel(session.queue.repeatMode)}${unavailableSummary}.`;
};

export const buildPlaylistPlaybackSession = (
  options: BuildPlaylistPlaybackSessionOptions,
) => {
  if (options.playlist.items.length === 0) {
    return {
      issue: {
        message:
          'Add saved tracks or loops before starting this rehearsal playlist.',
        playlistId: options.playlist.id,
        title: 'Playlist is empty',
      } satisfies PlaylistPlaybackIssue,
      session: null,
    };
  }

  const recordings = options.recordings ?? getRecordingsSnapshot();
  const composites = options.composites ?? getCompositesSnapshot();
  const queue = createPlaybackQueue(
    options.playlist,
    options.loops,
    options.sources,
    {
      mode: options.mode,
      random: options.random,
      recordings,
      composites,
      repeatMode: options.repeatMode,
    },
  );

  if (queue.items.length === 0) {
    return {
      issue: {
        message:
          'This rehearsal playlist does not currently contain any playable saved tracks or loops.',
        playlistId: options.playlist.id,
        title: 'Playlist has no playable items',
      } satisfies PlaylistPlaybackIssue,
      session: null,
    };
  }

  const startIndex = options.startEntryId
    ? queue.items.findIndex((item) => {
        return item.playlistEntryId === options.startEntryId;
      })
    : 0;

  if (options.startEntryId && startIndex < 0) {
    return {
      issue: {
        message:
          'The selected playlist item is not currently playable. Choose another row or remove the unavailable item from this rehearsal set.',
        playlistId: options.playlist.id,
        title: 'Playlist item unavailable',
      } satisfies PlaylistPlaybackIssue,
      session: null,
    };
  }

  return {
    issue: null,
    session: {
      currentIndex: startIndex,
      hasCompleted: false,
      playlistId: options.playlist.id,
      playlistName: options.playlist.name,
      queue,
      requestedItemCount: options.playlist.items.length,
      // Lets shuffle be turned off later by restoring the playlist order.
      unshuffledItems:
        queue.mode === 'shuffle'
          ? resolvePlaylistItems(
              options.playlist,
              options.loops,
              options.sources,
              recordings,
              composites,
            )
          : undefined,
    } satisfies PlaylistPlaybackSession,
  };
};

export const updatePlaylistPlaybackRepeatMode = (
  session: PlaylistPlaybackSession,
  repeatMode: RepeatMode,
): PlaylistPlaybackSession => {
  return {
    ...session,
    queue: {
      ...session.queue,
      repeatMode,
    },
  };
};

export const resolvePlaylistPlaybackAdvance = (
  session: PlaylistPlaybackSession,
): {
  nextPlayableItem: PlayableItem | null;
  nextSession: PlaylistPlaybackSession;
} => {
  const nextIndex = resolveNextQueueIndex(
    session.currentIndex,
    session.queue.items.length,
    session.queue.repeatMode,
  );

  if (nextIndex === null) {
    return {
      nextPlayableItem: null,
      nextSession: {
        ...session,
        hasCompleted: true,
      },
    };
  }

  return {
    nextPlayableItem: session.queue.items[nextIndex] ?? null,
    nextSession: {
      ...session,
      currentIndex: nextIndex,
      hasCompleted: false,
    },
  };
};

export const resolvePlaylistPlaybackRewind = (
  session: PlaylistPlaybackSession,
): {
  previousPlayableItem: PlayableItem | null;
  previousSession: PlaylistPlaybackSession;
} => {
  const previousIndex = resolvePreviousQueueIndex(
    session.currentIndex,
    session.queue.items.length,
    session.queue.repeatMode,
  );

  if (previousIndex === null) {
    return {
      previousPlayableItem: null,
      previousSession: {
        ...session,
        hasCompleted: false,
      },
    };
  }

  return {
    previousPlayableItem: session.queue.items[previousIndex] ?? null,
    previousSession: {
      ...session,
      currentIndex: previousIndex,
      hasCompleted: false,
    },
  };
};

export const getPlaylistPlaybackActionCopy = (options: {
  activeSession: PlaylistPlaybackSession | null;
  isPreparing: boolean;
  mode: RehearsalQueueMode;
  playbackState: SavedTrackPlaybackState | undefined;
  selectedPlaylist: Playlist | null;
}): PlaylistPlaybackActionCopy => {
  if (!options.selectedPlaylist) {
    return {
      disabled: true,
      label: 'Select playlist',
    };
  }

  if (options.selectedPlaylist.items.length === 0) {
    return {
      disabled: true,
      label: 'Add items first',
    };
  }

  const isActiveMode =
    options.activeSession?.playlistId === options.selectedPlaylist.id &&
    options.activeSession.queue.mode === options.mode;

  // Starting another mode or playlist supersedes a load still in progress.
  if (!isActiveMode) {
    return {
      disabled: false,
      label: getBaseActionLabel(options.mode),
    };
  }

  if (options.isPreparing) {
    return {
      disabled: true,
      label: 'Loading…',
    };
  }

  return {
    disabled: false,
    label: getBaseActionLabel(options.mode),
  };
};
