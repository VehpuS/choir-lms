import type {
  CompositeTrack,
  DriveAudioSource,
  NamedLoop,
  PlayableItem,
  PlaybackShaping,
  Playlist,
  RehearsalLibraryFileTree,
} from '@org/audio-library-models';

import type { SavedTrackPlaybackState } from '../../library/playback/utils/saved-track-playback-view-model';
import type { PlaylistPlaybackSession } from '../../library/playlists/utils/saved-playlist-playback-view-model';

/** The library as the tools read it: what the Library screen shows. */
export type AgentLibrary = {
  composites: readonly CompositeTrack[];
  isLoading: boolean;
  loops: readonly NamedLoop[];
  playlists: readonly Playlist[];
  sources: readonly DriveAudioSource[];
  tree: RehearsalLibraryFileTree | null;
};

/** Playback as the tools read it: what the playback screen shows. */
export type AgentPlayback = {
  activePlayableItem: PlayableItem | null;
  activePlaylistSession: PlaylistPlaybackSession | null;
  isPreparing: boolean;
  playbackState: SavedTrackPlaybackState | undefined;
  progress: { position: number };
  shaping: {
    effective: Pick<PlaybackShaping, 'pitchSemitones' | 'speedMultiplier'>;
  };
};

/** Read again for each call, so a tool never answers from an older screen. */
export type AgentToolContext = {
  library: AgentLibrary;
  playback: AgentPlayback;
};
