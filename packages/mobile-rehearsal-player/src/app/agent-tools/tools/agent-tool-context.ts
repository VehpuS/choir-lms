import type {
  CompositeTrack,
  DriveAudioSource,
  NamedLoop,
  PlayableItem,
  PlaybackShaping,
  Playlist,
  RehearsalLibraryFileTree,
  TrackMarker,
} from '@org/audio-library-models';

import type { useSourceMarkers } from '../../library/markers/hooks/use-source-markers';
import type { useSavedTrackPlayback } from '../../library/playback/hooks/use-saved-track-playback';

type LivePlayback = ReturnType<typeof useSavedTrackPlayback>;

/** The library as the tools use it: what the Library screen shows and saves. */
export type AgentLibrary = {
  addMarker: ReturnType<typeof useSourceMarkers>['addMarker'];
  composites: CompositeTrack[];
  createPlaylist: (playlist: Playlist) => Promise<Playlist | null>;
  isLoading: boolean;
  loops: NamedLoop[];
  /** The markers saved on it, or on the track it is an adjusted copy of. */
  markersFor: (source: DriveAudioSource) => readonly TrackMarker[];
  /** A track's length, read from its file without playing it, and saved. */
  measureDuration: (source: DriveAudioSource) => Promise<number | null>;
  /** The tracks, and each composite as the source its loops and markers use. */
  ownerSources: DriveAudioSource[];
  playlists: Playlist[];
  saveLoop: (loop: NamedLoop) => Promise<boolean>;
  sources: DriveAudioSource[];
  tree: RehearsalLibraryFileTree | null;
  updatePlaylist: (playlist: Playlist) => Promise<Playlist | null>;
};

/** Playback as the tools use it: what the playback screen shows and controls. */
export type AgentPlayback = Pick<
  LivePlayback,
  | 'activePlaylistSession'
  | 'isPreparing'
  | 'issue'
  | 'pauseActivePlayback'
  | 'playPlayableItem'
  | 'playbackState'
  | 'queuePlayableItemsNext'
  | 'queuePlayableItemsUpNext'
  | 'seekActivePlaybackToPosition'
  | 'skipToNextItem'
  | 'skipToPreviousItem'
  | 'toggleActivePlayback'
  | 'toggleItemQueuePlayback'
  | 'togglePlaylistPlayback'
> & {
  activePlayableItem: PlayableItem | null;
  /** The count or intro before a track, while the track itself still waits. */
  isIntroPlaying: () => boolean;
  progress: { position: number };
  shaping: {
    canShapePitch: boolean;
    effective: Pick<PlaybackShaping, 'pitchSemitones' | 'speedMultiplier'>;
    lockedReason?: string | null;
    onSetPitchSemitones: (semitones: number) => void;
    onSetSpeedMultiplier: (multiplier: number) => void;
    pitchUnavailableReason?: string | null;
  };
};

/** Read again for each call, so a tool never answers from an older screen. */
export type AgentToolContext = {
  library: AgentLibrary;
  playback: AgentPlayback;
};
