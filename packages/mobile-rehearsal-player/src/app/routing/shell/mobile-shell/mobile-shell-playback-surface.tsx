import type { PlayableItem } from '@org/audio-library-models';

import type { PlaylistPlaybackSession } from '../../../library/playlists/utils/saved-playlist-playback-view-model';
import { PlaybackSurface } from '../../playback/playback-surface';
import type { PlaybackShapingControls } from '../../playback/shaping/shaping-surface-model';
import type {
  NowPlayingSurfaceSummary,
  UpNextSurfaceSummary,
} from '../shell-model';

type PlaybackSurfaceKey = 'now-playing' | 'queue' | 'shaping';

type MobileShellPlaybackSurfaceProps = {
  activePlayableItem: PlayableItem | null;
  activeQueueMode: PlaylistPlaybackSession['queue']['mode'] | null;
  activeRepeatMode: PlaylistPlaybackSession['queue']['repeatMode'] | null;
  canSeekActivePlayback: boolean;
  canSkipNextItem: boolean;
  canSkipPreviousItem: boolean;
  downloadLabel: string | null;
  isPlaybackLoading: boolean;
  isPlaybackToggleDisabled: boolean;
  isSavingQueueAsPlaylist: boolean;
  nowPlayingSummary: NowPlayingSurfaceSummary | null;
  onAdjustPlaybackVolume: (volumeLevel: number) => void;
  onClose: () => void;
  onEditActiveLoop: (loopId: string) => void;
  onMoveQueueItem: (fromIndex: number, toIndex: number) => void;
  onMoveQueueItemToEnd: (index: number) => void;
  onMoveQueueItemToStart: (index: number) => void;
  onPlayQueueItem: (index: number) => void;
  onRemoveQueueItem: (index: number) => void;
  onRequestUpdateQueuePlaylist: (
    action: NonNullable<
      NonNullable<UpNextSurfaceSummary['queuePlaylistActions']>['updateAction']
    >,
  ) => void;
  onSaveQueueAsPlaylist: () => void;
  onSeekBackward: () => void;
  onSeekForward: () => void;
  onSeekToPosition: (positionSeconds: number) => void;
  onBackToStart: () => void;
  onSelectQueueMode: (mode: PlaylistPlaybackSession['queue']['mode']) => void;
  onSelectRepeatMode: (
    mode: PlaylistPlaybackSession['queue']['repeatMode'],
  ) => void;
  onShowNowPlaying: () => void;
  onShowQueue: () => void;
  onShowShaping: () => void;
  onSkipNextItem: () => void;
  onSkipPreviousItem: () => void;
  onTogglePlayback: () => void;
  playbackPositionSeconds: number;
  playbackToggleLabel: string;
  playbackVolumeLevel: number;
  queueSummary: UpNextSurfaceSummary | null;
  shaping: PlaybackShapingControls;
  surface: PlaybackSurfaceKey | null;
};

export const MobileShellPlaybackSurface = (
  props: MobileShellPlaybackSurfaceProps,
) => {
  return (
    <PlaybackSurface
      activePlayableItem={props.activePlayableItem}
      activeQueueMode={props.activeQueueMode}
      activeRepeatMode={props.activeRepeatMode}
      canSeekActivePlayback={props.canSeekActivePlayback}
      canSkipNextItem={props.canSkipNextItem}
      canSkipPreviousItem={props.canSkipPreviousItem}
      downloadLabel={props.downloadLabel}
      isPlaybackLoading={props.isPlaybackLoading}
      isPlaybackToggleDisabled={props.isPlaybackToggleDisabled}
      isSavingQueueAsPlaylist={props.isSavingQueueAsPlaylist}
      nowPlayingSummary={props.nowPlayingSummary}
      onAdjustPlaybackVolume={props.onAdjustPlaybackVolume}
      onClose={props.onClose}
      onEditActiveLoop={props.onEditActiveLoop}
      onMoveQueueItem={props.onMoveQueueItem}
      onMoveQueueItemToEnd={props.onMoveQueueItemToEnd}
      onMoveQueueItemToStart={props.onMoveQueueItemToStart}
      onPlayQueueItem={props.onPlayQueueItem}
      onRemoveQueueItem={props.onRemoveQueueItem}
      onRequestUpdateQueuePlaylist={props.onRequestUpdateQueuePlaylist}
      onSaveQueueAsPlaylist={props.onSaveQueueAsPlaylist}
      onSeekBackward={props.onSeekBackward}
      onSeekForward={props.onSeekForward}
      onSeekToPosition={props.onSeekToPosition}
      onBackToStart={props.onBackToStart}
      onSelectQueueMode={props.onSelectQueueMode}
      onSelectRepeatMode={props.onSelectRepeatMode}
      onShowNowPlaying={props.onShowNowPlaying}
      onShowQueue={props.onShowQueue}
      onShowShaping={props.onShowShaping}
      onSkipNextItem={props.onSkipNextItem}
      onSkipPreviousItem={props.onSkipPreviousItem}
      onTogglePlayback={props.onTogglePlayback}
      playbackPositionSeconds={props.playbackPositionSeconds}
      playbackToggleLabel={props.playbackToggleLabel}
      playbackVolumeLevel={props.playbackVolumeLevel}
      queueSummary={props.queueSummary}
      shaping={props.shaping}
      surface={props.surface}
    />
  );
};
