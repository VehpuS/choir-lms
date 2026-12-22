import { useListeningHandover } from '../../listening-engine/use-listening-handover';
import { usePrepareAhead } from '../../listening-engine/use-prepare-ahead';
import {
  getSourceCapabilities,
  type PlayableItem,
  type RepeatMode,
} from '@org/audio-library-models';
import { type DriveAuthorizationState } from '@org/google-drive';
import type { Dispatch, SetStateAction } from 'react';
import { useRef, useState } from 'react';

import { isDriveAuthorizationFailure } from '../../../../auth/google-drive/utils/authorization';
import { type ActivePlaylistContext } from '../../../playlists/utils/playlist-session-mode';
import { type PlaylistPlaybackSession } from '../../../playlists/utils/saved-playlist-playback-view-model';
import { resolvePreviewRangeSync } from '../../utils/loop-preview-item';
import { useMediaSession } from '../../../../components/media-session/use-media-session';
import { useScreenWakeLock } from '../../../../components/wake-lock/use-screen-wake-lock';
import { dispatchSavedTrackPlaybackRemoteCommand } from '../../utils/saved-track-playback-remote-controls';
import { createSavedTrackPlaybackController } from '../../utils/saved-track-playback-controller';
import { createSavedTrackPlaybackControllerOptionsProxy } from '../../utils/saved-track-playback-controller/shared';
import {
  createSavedTrackPlaybackAuthorizationIssue,
  type SavedTrackPlaybackIssue,
} from '../../utils/saved-track-playback-view-model';
import {
  useSavedTrackPlayerPlaybackState,
  useSavedTrackPlayerProgress,
} from '../../utils/saved-track-player-interop';
import { usePlaybackShaping } from '../../shaping/use-playback-shaping';
import { createSavedTrackPlaybackActions } from './actions';
import { useSavedTrackPlaybackEffects } from './effects';
import { useNextQueueItemPrefetch } from './use-next-queue-item-prefetch';
import {
  DEFAULT_PLAYBACK_VOLUME_LEVEL,
  trackPlayerState,
  type SyncActivePlaylistContextOptions,
} from './shared';
import { createPreparingTracker } from './preparing-tracker';
import { useGatedSavedTrackProgress } from './use-gated-progress';
import { createSyncActivePlaylistContext } from './sync-playlist-context';

const PROGRESS_POLL_INTERVAL_MS = 500;

export const useSavedTrackPlayback = (
  authState: DriveAuthorizationState,
  onAuthorizationExpired?: () => void,
  onAuthorizationRequired?: () => Promise<void> | void,
) => {
  const [activePlayableItem, setActivePlayableItem] =
    useState<PlayableItem | null>(null);
  const [activePlaylistSession, setActivePlaylistSession] =
    useState<PlaylistPlaybackSession | null>(null);
  const [isPreparing, setIsPreparingState] = useState(false);
  const preparingTrackerRef = useRef<ReturnType<
    typeof createPreparingTracker
  > | null>(null);

  if (!preparingTrackerRef.current) {
    preparingTrackerRef.current = createPreparingTracker(setIsPreparingState);
  }

  const { reset: resetPreparing, setIsPreparing } = preparingTrackerRef.current;
  const [issue, setIssueState] = useState<SavedTrackPlaybackIssue | null>(null);
  const [playlistRepeatMode, setPlaylistRepeatModeState] =
    useState<RepeatMode>('off');
  const [volumeLevel, setVolumeLevel] = useState(DEFAULT_PLAYBACK_VOLUME_LEVEL);
  const activePlayableItemRef = useRef<PlayableItem | null>(null);
  const activePlaylistContextRef = useRef<ActivePlaylistContext | null>(null);
  const activePlaylistSessionRef = useRef<PlaylistPlaybackSession | null>(null);
  const isAdvancingPlaylistRef = useRef(false);
  const issueRef = useRef<SavedTrackPlaybackIssue | null>(null);
  const onAuthorizationExpiredRef = useRef(onAuthorizationExpired);
  const playbackControllerRef = useRef<ReturnType<
    typeof createSavedTrackPlaybackController
  > | null>(null);
  const setIssueRef = useRef<Dispatch<
    SetStateAction<SavedTrackPlaybackIssue | null>
  > | null>(null);
  const syncActivePlaylistContextRef = useRef<
    ((options: SyncActivePlaylistContextOptions) => void) | null
  >(null);
  const volumeLevelRef = useRef(DEFAULT_PLAYBACK_VOLUME_LEVEL);
  const repeatModeRef = useRef<RepeatMode>('off');
  const shaping = usePlaybackShaping();
  const playbackState = useSavedTrackPlayerPlaybackState().state;
  const { progress, progressGate } = useGatedSavedTrackProgress(
    useSavedTrackPlayerProgress(PROGRESS_POLL_INTERVAL_MS),
  );

  onAuthorizationExpiredRef.current = onAuthorizationExpired;
  issueRef.current = issue;

  if (!setIssueRef.current) {
    setIssueRef.current = (nextIssue) => {
      const resolvedIssue =
        typeof nextIssue === 'function'
          ? nextIssue(issueRef.current)
          : nextIssue;

      if (resolvedIssue && isDriveAuthorizationFailure(resolvedIssue.message)) {
        const authorizationIssue =
          createSavedTrackPlaybackAuthorizationIssue(resolvedIssue);

        issueRef.current = authorizationIssue;
        onAuthorizationExpiredRef.current?.();
        setIssueState(authorizationIssue);
        return;
      }

      issueRef.current = resolvedIssue;
      setIssueState(resolvedIssue);
    };
  }

  const setIssue = setIssueRef.current;
  const playbackControllerOptionsRef = useRef({
    authState,
    activePlayableItemRef,
    activePlaylistSessionRef,
    isAdvancingPlaylistRef,
    isPreparing,
    playbackState,
    progressDurationSeconds: progress.duration,
    progressGate,
    progressPositionSeconds: progress.position,
    setActivePlayableItem,
    setActivePlaylistSession,
    setIsPreparing,
    setIssue,
    setVolumeLevel,
    volumeLevelRef,
  });

  playbackControllerOptionsRef.current = {
    authState,
    activePlayableItemRef,
    activePlaylistSessionRef,
    isAdvancingPlaylistRef,
    isPreparing,
    playbackState,
    progressDurationSeconds: progress.duration,
    progressGate,
    progressPositionSeconds: progress.position,
    setActivePlayableItem,
    setActivePlaylistSession,
    setIsPreparing,
    setIssue,
    setVolumeLevel,
    volumeLevelRef,
  };

  if (!playbackControllerRef.current) {
    playbackControllerRef.current = createSavedTrackPlaybackController(
      createSavedTrackPlaybackControllerOptionsProxy(
        playbackControllerOptionsRef,
      ),
    );
  }

  const playbackController = playbackControllerRef.current;

  if (!syncActivePlaylistContextRef.current) {
    syncActivePlaylistContextRef.current = createSyncActivePlaylistContext({
      activePlayableItemRef,
      activePlaylistContextRef,
      activePlaylistSessionRef,
      playbackControllerRef,
      setActivePlayableItem,
      setActivePlaylistSession,
      setIssue,
    });
  }

  useSavedTrackPlaybackEffects({
    activePlayableItem,
    activePlayableItemRef,
    activePlaylistSession,
    activePlaylistSessionRef,
    playbackController,
    playbackState,
    playbackStateRef: playbackControllerOptionsRef,
    playlistRepeatMode,
    progressDurationSeconds: progress.duration,
    progressPositionSeconds: progress.position,
    repeatModeRef,
    resetPreparing,
    setActivePlayableItem,
    setIssue,
    setVolumeLevel,
    volumeLevel,
    volumeLevelRef,
  });

  // The playing track moves between the media element and the engine when a
  // microphone opens or closes (clear-playback-while-listening Decision 4).
  useListeningHandover({
    activeItemId: activePlayableItem?.id ?? null,
    isPreparing,
    sync: playbackController.syncListeningPlayer,
  });

  usePrepareAhead({
    accessToken: authState.accessToken ?? null,
    activeItem: activePlayableItem,
    session: activePlaylistSession,
  });

  // The screen stays on while a track plays, and the lock screen and media
  // keys (web) show it and can drive it through the same remote commands the
  // native lock screen uses.
  const isPlaying = playbackState === trackPlayerState.Playing;

  useNextQueueItemPrefetch({
    accessToken: authState.accessToken ?? null,
    isPlaying,
    session: activePlaylistSession,
  });
  useScreenWakeLock(isPlaying);
  useMediaSession({
    onCommand: (command) => {
      void dispatchSavedTrackPlaybackRemoteCommand(command);
    },
    snapshot: {
      durationSeconds: progress.duration,
      // A YouTube track only plays while its player is on screen, so it is
      // not offered to the lock screen (external-music-sources design 8).
      hasItem:
        activePlayableItem !== null &&
        getSourceCapabilities(activePlayableItem.source)['lock-screen']
          .supported,
      isPlaying,
      playbackRate: shaping.effective.speedMultiplier,
      positionSeconds: progress.position,
      title: activePlayableItem?.title ?? null,
    },
  });

  const actions = createSavedTrackPlaybackActions({
    authState,
    activePlayableItemRef,
    activePlaylistContextRef,
    activePlaylistSessionRef,
    playbackController,
    playbackState,
    playlistRepeatMode,
    requestAuthorization: onAuthorizationRequired,
    repeatModeRef,
    setActivePlayableItem,
    setActivePlaylistSession,
    setIsPreparing,
    setIssue,
    setPlaylistRepeatModeState,
  });

  // The loop editor changing its range while its preview plays: the active
  // item takes the new range without a reload (tasks 8.38, 8.46).
  const syncActivePreviewRange = (previewItem: PlayableItem) => {
    const sync = resolvePreviewRangeSync({
      active: activePlayableItemRef.current,
      playbackPositionSeconds: progress.position,
      preview: previewItem,
    });

    if (!sync.shouldUpdate) {
      return Promise.resolve();
    }

    activePlayableItemRef.current = previewItem;
    setActivePlayableItem(previewItem);

    return sync.seekToSeconds === null
      ? Promise.resolve()
      : playbackController.seekActivePlayableItemTo(
          previewItem,
          sync.seekToSeconds,
        );
  };

  return {
    activePlayableItem,
    activePlaylistSession,
    isPreparing,
    issue,
    playbackState,
    playlistRepeatMode,
    progress,
    resolveTrackDuration: playbackController.resolveTrackDuration,
    shaping,
    volumeLevel,
    syncActivePlaylistContext: syncActivePlaylistContextRef.current,
    syncActivePreviewRange,
    ...actions,
  };
};
