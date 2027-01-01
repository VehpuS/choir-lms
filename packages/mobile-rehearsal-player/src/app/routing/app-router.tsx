import { aggregateRehearsalLibraryTags } from '@org/audio-library-runtime';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AgentToolsHost } from '../agent-tools/agent-tools-host';
import { useGoogleDriveAuthorization } from '../auth/google-drive/hooks/use-authorization';
import { IntroSheetHost } from '../library/intro/intro-sheet-host';
import { LyricsHosts } from '../library/lyrics/components/lyrics-hosts';
import {
  PlaybackMarkersProvider,
  usePlaybackMarkersValue,
} from '../library/markers/hooks/use-playback-markers';
import { MarkerHosts } from '../library/markers/components/marker-hosts';
import { CompositeHost } from '../library/composite/composite-host';
import { useComposites } from '../library/composite/store/composite-store-instance';
import { RecordingHosts } from '../library/recording/components/recording-hosts';
import { SheetMusicHost } from '../library/sheet-music/manager/sheet-music-host';
import { AddToTracksHost } from '../library/sheet-music/attach/add-to-tracks-host';
import { LibrarySheetMusicHost } from '../library/sheet-music/saved/library-sheet-music-host';
import { OriginalRecordingHost } from '../library/original-recording/original-recording-host';
import { DeviceTrackHost } from '../library/device-tracks/device-track-host';
import { YouTubeTrackHost } from '../library/youtube/add/youtube-track-host';
import { SavedItemAvailabilityProvider } from '../library/components/saved-item-menu/saved-item-availability-context';
import { isLoopPreviewItem } from '../library/playback/utils/loop-preview-item';
import { useSavedTrackPlayback } from '../library/playback/hooks/use-saved-track-playback';
import { getSavedTrackPlaybackActionCopy } from '../library/playback/utils/saved-track-playback-view-model';
import { canShowQueuePlaylistActions } from '../library/playlists/utils/saved-playlist-playback-view-model';
import type { SavedRehearsalLibraryView } from '../library/saved-rehearsal-library/detail-mode';
import { useRehearsalLibraryController } from '../library/saved-rehearsal-library/use-rehearsal-library-controller';
import { AddScreen } from '../screens/add';
import { LibraryScreen } from '../screens/library';
import { useTrackRevealNavigation } from './use-track-reveal-navigation';
import { AppRouterRecentsScreen } from '../screens/recents/app-router-recents-screen';
import {
  appendRecentRehearsalItem,
  persistRecentRehearsalHistory,
  restoreRecentRehearsalHistory,
} from '../screens/recents/history';
import { getRecentRehearsalToRecord } from '../screens/recents/recent-recording';
import { LibraryBundleHost } from '../library/bundle/library-bundle-host';
import { MobileShell } from './shell/mobile-shell';
import type { ShellDestinationKey } from './shell/shell-model';
import { getPlaybackShapingContextLabel } from './shell/shell-playback-summary-model';
import { useRequestChannel, useRequestSignal } from './use-request-channel';
import { useSavedItemAvailability } from './use-saved-item-availability';
import { buildAgentToolContext } from './build-agent-tool-context';
import { useAppRouterPlaybackShaping } from './use-app-router-playback-shaping';
import { useAppRouterQueuePlaylistActions } from './use-app-router-queue-playlist-actions';

const PLAYBACK_SEEK_STEP_SECONDS = 15;

export const AppRouter = () => {
  const authorization = useGoogleDriveAuthorization();
  const playback = useSavedTrackPlayback(
    authorization.authState,
    authorization.expireAuthorization,
    authorization.startAuthorization,
  );
  const [recentRehearsalHistory, setRecentRehearsalHistory] = useState(
    [] as Awaited<ReturnType<typeof restoreRecentRehearsalHistory>>,
  );
  const destinationRequest = useRequestChannel<ShellDestinationKey>('library');
  const libraryViewRequest =
    useRequestChannel<SavedRehearsalLibraryView>('files');
  const tagRequest = useRequestChannel<string | null>(null);
  // Opens a saved playlist's detail in the Library (from Recents).
  const playlistRequest = useRequestChannel<string | null>(null);
  useTrackRevealNavigation({
    openLibrary: () => destinationRequest.request('library'),
    openTracksView: () => libraryViewRequest.request('tracks'),
  });
  const closeTagDetailRequest = useRequestSignal();
  // The loop editor is a sheet over whatever is showing, so the playback
  // sheet stays open beneath it and audio keeps playing (Decision 12).
  const loopEditRequest = useRequestChannel<string | null>(null);
  const [isRecentRehearsalHistoryReady, setIsRecentRehearsalHistoryReady] =
    useState(false);
  const libraryController = useRehearsalLibraryController({
    authState: authorization.authState,
    googleAuthConfigured: authorization.googleAuthConfigured,
    onAuthorizationExpired: authorization.expireAuthorization,
    onAuthorizationRequired: authorization.startAuthorization,
    onRequestAddDestination: () => {
      destinationRequest.request('add');
    },
    playback,
  });
  const savedComposites = useComposites();
  const playbackShaping = useAppRouterPlaybackShaping({
    libraryController,
    playback,
  });
  const playbackActionCopy = playback.activePlayableItem
    ? getSavedTrackPlaybackActionCopy({
        activePlayableItem: playback.activePlayableItem,
        isPreparing: playback.isPreparing,
        playableItem: playback.activePlayableItem,
        playbackState: playback.playbackState,
      })
    : null;
  const savedItemAvailability = useSavedItemAvailability({
    onViewTrackLoops: () => {
      destinationRequest.request('library');
    },
    savedLoops: libraryController.savedLibrary.savedLoops,
    savedSources: libraryController.savedLibrary.savedLibrarySources,
  });
  const playbackMarkers = usePlaybackMarkersValue({
    jumpToMarker: playback.jumpToMarker,
    markersFor: libraryController.savedLibrary.markers.markersFor,
  });
  const libraryTagUsage = useMemo(() => {
    return aggregateRehearsalLibraryTags({
      entityCollections: {
        loops: libraryController.savedLibrary.savedLoops,
        playlists: libraryController.playlists.savedPlaylists,
        sources: libraryController.savedLibrary.savedLibrarySources,
      },
      folders: libraryController.savedLibrary.files.folders,
    });
  }, [
    libraryController.savedLibrary.files.folders,
    libraryController.savedLibrary.savedLibrarySources,
    libraryController.savedLibrary.savedLoops,
    libraryController.playlists.savedPlaylists,
  ]);

  // Read by the recording effect without re-running it when the library changes.
  const savedPlaylistsRef = useRef(libraryController.playlists.savedPlaylists);
  savedPlaylistsRef.current = libraryController.playlists.savedPlaylists;

  const { handleSaveQueueAsPlaylist, handleUpdateQueuePlaylist } =
    useAppRouterQueuePlaylistActions({ libraryController, playback });

  useEffect(() => {
    let isDisposed = false;

    const hydrateRecentRehearsalHistory = async () => {
      const restoredHistory = await restoreRecentRehearsalHistory();

      if (isDisposed) {
        return;
      }

      setRecentRehearsalHistory(restoredHistory);
      setIsRecentRehearsalHistoryReady(true);
    };

    void hydrateRecentRehearsalHistory();

    return () => {
      isDisposed = true;
    };
  }, []);

  useEffect(() => {
    const activePlayableItem = playback.activePlayableItem;

    // A loop editor preview is not something to come back to until it is saved
    // as a loop (task 8.95).
    if (!isRecentRehearsalHistoryReady || !activePlayableItem) {
      return;
    }

    if (isLoopPreviewItem(activePlayableItem)) return;

    const recentToRecord = getRecentRehearsalToRecord({
      activePlayableItem,
      activePlaylistSession: playback.activePlaylistSession,
      playedAt: new Date().toISOString(),
      resolvePlaylistName: (playlistId) =>
        savedPlaylistsRef.current.find(({ id }) => id === playlistId)?.name ??
        null,
    });

    if (!recentToRecord) return;

    setRecentRehearsalHistory((currentHistory) => {
      const nextHistory = appendRecentRehearsalItem(
        currentHistory,
        recentToRecord,
      );

      void persistRecentRehearsalHistory(nextHistory);

      return nextHistory;
    });
  }, [
    isRecentRehearsalHistoryReady,
    playback.activePlayableItem,
    playback.activePlaylistSession,
  ]);

  return (
    <SavedItemAvailabilityProvider value={savedItemAvailability}>
      <PlaybackMarkersProvider value={playbackMarkers}>
        <MobileShell
          activePlayableItem={playback.activePlayableItem}
          activePlaylistSession={playback.activePlaylistSession}
          activeQueueMode={playback.activePlaylistSession?.queue.mode ?? null}
          activeRepeatMode={playback.playlistRepeatMode}
          canShowQueuePlaylistActions={canShowQueuePlaylistActions(
            playback.activePlaylistSession,
          )}
          canSeekActivePlayback={
            playback.activePlayableItem !== null && !playback.isPreparing
          }
          // Skipping during a load supersedes it (8.33), so only a queue is needed.
          canSkipNextItem={playback.activePlaylistSession !== null}
          canSkipPreviousItem={playback.activePlaylistSession !== null}
          requestedDestination={destinationRequest.value}
          requestedDestinationRequestId={destinationRequest.requestId}
          recentsScreen={
            <AppRouterRecentsScreen
              authorization={authorization}
              libraryTagUsage={libraryTagUsage}
              onRequestLibraryDestination={() => {
                destinationRequest.request('library');
              }}
              onRequestPlaylistDetail={(playlistId) => {
                destinationRequest.request('library');
                libraryViewRequest.request('playlists');
                playlistRequest.request(playlistId);
              }}
              onSelectTag={(tag) => {
                tagRequest.request(tag);
                destinationRequest.request('library');
              }}
              onViewAllTags={() => {
                destinationRequest.request('library');
                libraryViewRequest.request('tags');
              }}
              playback={playback}
              recentRehearsalHistory={recentRehearsalHistory}
              savedLoopIds={savedItemAvailability.savedLoopIds}
              savedLoops={libraryController.savedLibrary.savedLoops}
              savedPlaylists={libraryController.playlists.savedPlaylists}
              savedSourceIds={savedItemAvailability.savedSourceIds}
              savedSources={libraryController.savedLibrary.savedLibrarySources}
              savedTrackCount={libraryController.savedLibrary.trackCount}
            />
          }
          isPlaybackPreparing={playback.isPreparing}
          isSavingQueueAsPlaylist={
            libraryController.savedLibrary.pendingSourceId !== null ||
            libraryController.playlists.pendingPlaylistId !== null
          }
          isPlaybackToggleDisabled={playbackActionCopy?.disabled ?? true}
          libraryScreen={(isActive) => (
            <LibraryScreen
              authorization={authorization}
              closeTagDetailRequestId={closeTagDetailRequest.requestId}
              isActive={isActive}
              libraryController={libraryController}
              onRequestAddDestination={() => {
                destinationRequest.request('add');
              }}
              playback={playback}
              requestedPlaylistId={playlistRequest.value}
              requestedPlaylistRequestId={playlistRequest.requestId}
              requestedLoopEditId={loopEditRequest.value}
              requestedLoopEditRequestId={loopEditRequest.requestId}
              requestedTag={tagRequest.value}
              requestedTagRequestId={tagRequest.requestId}
              requestedView={libraryViewRequest.value}
              requestedViewRequestId={libraryViewRequest.requestId}
            />
          )}
          onCloseTagDetail={closeTagDetailRequest.signal}
          onEditActiveLoop={loopEditRequest.request}
          onSeekBackward={() => {
            void playback.seekActivePlaybackBySeconds(
              -PLAYBACK_SEEK_STEP_SECONDS,
            );
          }}
          onSeekForward={() => {
            void playback.seekActivePlaybackBySeconds(
              PLAYBACK_SEEK_STEP_SECONDS,
            );
          }}
          onSeekToPosition={(positionSeconds) => {
            void playback.seekActivePlaybackToPosition(positionSeconds);
          }}
          onBackToStart={() => {
            void playback.backToStart();
          }}
          onMoveQueueItem={(fromIndex, toIndex) => {
            playback.moveQueueItem(fromIndex, toIndex);
          }}
          onMoveQueueItemToEnd={(index) => {
            playback.moveQueueItemToEnd(index);
          }}
          onMoveQueueItemToStart={(index) => {
            playback.moveQueueItemToStart(index);
          }}
          onPlayQueueItem={(index) => {
            void playback.playQueueItem(index);
          }}
          onRemoveQueueItem={(index) => {
            playback.removeQueueItem(index);
          }}
          onSaveQueueAsPlaylist={handleSaveQueueAsPlaylist}
          onUpdateQueuePlaylist={handleUpdateQueuePlaylist}
          onSelectQueueMode={(mode) => {
            playback.setPlaylistQueueMode(mode);
          }}
          onSelectRepeatMode={(mode) => {
            playback.setPlaylistRepeatMode(mode);
          }}
          onSetPlaybackVolume={(volumeLevel) => {
            void playback.setPlaybackVolume(volumeLevel);
          }}
          onSkipNextItem={() => {
            void playback.skipToNextItem();
          }}
          onSkipPreviousItem={() => {
            void playback.skipToPreviousItem();
          }}
          onTogglePlayback={() => {
            void playback.toggleActivePlayback();
          }}
          playbackPositionSeconds={playback.progress.position}
          playbackToggleLabel={playbackActionCopy?.label ?? 'Play'}
          playbackVolumeLevel={playback.volumeLevel}
          playbackShaping={playbackShaping}
          playbackShapingLabel={getPlaybackShapingContextLabel(
            playback.shaping.effective,
          )}
          playbackState={playback.playbackState}
          savedLibraryConfirmationDialog={libraryController.confirmationDialog}
          addScreen={(isActive) => (
            <AddScreen
              authorization={authorization}
              isActive={isActive}
              libraryController={libraryController}
              onOpenLibraryFolder={(folderId) => {
                libraryController.savedLibrary.files.openFolder(folderId);
                libraryViewRequest.request('files');
                destinationRequest.request('library');
              }}
            />
          )}
        />
        <LyricsHosts
          library={libraryController.savedLibrary}
          playback={playback}
        />
        <IntroSheetHost
          getDriveAccessToken={() => authorization.authState.accessToken}
          library={libraryController.savedLibrary}
          playback={playback}
        />
        <SheetMusicHost
          authorization={authorization}
          library={libraryController.savedLibrary}
          playback={playback}
        />
        <LibrarySheetMusicHost
          authorization={authorization}
          files={libraryController.savedLibrary.files}
        />
        <AddToTracksHost library={libraryController.savedLibrary} />
        <OriginalRecordingHost
          library={libraryController.savedLibrary}
          playback={playback}
        />
        <DeviceTrackHost
          authorization={authorization}
          library={libraryController.savedLibrary}
        />
        <YouTubeTrackHost library={libraryController.savedLibrary} />
        <MarkerHosts
          library={libraryController.savedLibrary}
          playback={playback}
        />
        <CompositeHost
          authorization={authorization}
          library={libraryController.savedLibrary}
          playback={playback}
          playlists={libraryController.playlists}
        />
        <RecordingHosts
          authorization={authorization}
          library={libraryController.savedLibrary}
          playback={playback}
          playlists={libraryController.playlists}
        />
        <LibraryBundleHost
          authorization={authorization}
          onLibraryChanged={libraryController.refreshAll}
        />
        <AgentToolsHost
          {...buildAgentToolContext({
            accessToken: authorization.authState.accessToken ?? null,
            composites: savedComposites,
            libraryController,
            playback,
            shaping: playbackShaping,
          })}
        />
      </PlaybackMarkersProvider>
    </SavedItemAvailabilityProvider>
  );
};
