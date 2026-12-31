import {
  hasDriveFile,
  type CompositeTrack,
  type DriveAudioSource,
} from '@org/audio-library-models';

import type { AgentToolContext } from '../agent-tools/tools/agent-tool-context';
import { probeTrackDurationMs } from '../library/composite/create/probe-track-duration';
import { getActiveLeadIn } from '../library/intro/lead-in/active-lead-in';
import type { useSavedTrackPlayback } from '../library/playback/hooks/use-saved-track-playback';
import type { useRehearsalLibraryController } from '../library/saved-rehearsal-library/use-rehearsal-library-controller';
import type { useAppRouterPlaybackShaping } from './use-app-router-playback-shaping';

/** What the agent tools read and call: the same operations the screens use. */
export const buildAgentToolContext = ({
  accessToken,
  composites,
  libraryController: { playlists, savedLibrary },
  playback,
  shaping,
}: {
  accessToken: string | null;
  composites: readonly CompositeTrack[];
  libraryController: ReturnType<typeof useRehearsalLibraryController>;
  playback: ReturnType<typeof useSavedTrackPlayback>;
  shaping: ReturnType<typeof useAppRouterPlaybackShaping>;
}): AgentToolContext => ({
  library: {
    addMarker: savedLibrary.markers.addMarker,
    composites: [...composites],
    createPlaylist: playlists.createPlaylist,
    isLoading:
      savedLibrary.isLoading ||
      savedLibrary.isSavedLoopsLoading ||
      savedLibrary.files.isLoading ||
      playlists.isLoading,
    loops: savedLibrary.savedLoops,
    markersFor: (source) => savedLibrary.markers.markersFor(source).explicit,
    measureDuration: async (source: DriveAudioSource) => {
      const durationMs = hasDriveFile(source)
        ? await probeTrackDurationMs(source, accessToken)
        : null;

      if (durationMs !== null) {
        await savedLibrary.saveResolvedSourceDuration(source.id, durationMs);
      }

      return durationMs;
    },
    ownerSources: savedLibrary.ownerSources,
    playlists: playlists.savedPlaylists,
    saveLoop: savedLibrary.saveLoop,
    sources: savedLibrary.savedLibrarySources,
    tree: savedLibrary.files.tree,
    updatePlaylist: playlists.updatePlaylist,
  },
  playback: {
    ...playback,
    isIntroPlaying: () => getActiveLeadIn() !== null,
    shaping,
  },
});
