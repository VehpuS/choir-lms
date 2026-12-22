import { type PlayableItem } from '@org/audio-library-models';
import { StyleSheet } from 'react-native';

import { OverflowMenuTrigger } from '../../../../components/overflow-menu-trigger';
import type { ExplorerRowSelection } from '../../../components/explorer/model';
import { OptionsMenuSheet } from '../../../components/options-menu-sheet';
import {
  useHasLyrics,
  useRecordingCountFor,
} from '../../../components/saved-item-menu/saved-item-availability-context';
import { resolveSavedLoopMenu } from '../../../components/saved-item-menu/saved-item-menus';
import { createLyricsMenuState } from '../../../lyrics/utils/lyrics-menu-action';
import { createOfflineMenuState } from '../../../offline/offline-menu-action';
import { useOfflineState } from '../../../offline/offline-state';
import { createIntroMenuState } from '../../../intro/intro-menu-action';
import { createMarkersMenuState } from '../../../markers/utils/markers-menu-action';
import { createLoopRecordingsMenuState } from '../../../recording/recordings-menu-action';
import { createSheetMusicMenuState } from '../../../sheet-music/utils/sheet-music-menu-action';
import { createOriginalRecordingMenuState } from '../../../original-recording/original-recording-menu-action';
import {
  getSavedTrackPlaybackActionCopy,
  getSavedTrackPlaybackItemIssue,
  isSavedTrackPlaybackActive,
  type SavedTrackPlaybackIssue,
  type SavedTrackPlaybackState,
} from '../../../playback/utils/saved-track-playback-view-model';
import {
  getSavedLoopItemIssue,
  type SavedLoopCard,
  type SavedLoopIssue,
} from '../../utils/saved-loop-view-model';
import { SavedLoopListCard } from './saved-loop-list-card';
import { resolveSavedLoopCardPresentation } from './saved-loop-list-card-model';

type SavedLoopListRowProps = {
  activePlayableItem: PlayableItem | null;
  canMutateLoops: boolean;
  canMutatePlaylists: boolean;
  canQueueAsNext: boolean;
  editingLoopId: string | null;
  highlightQuery: string | null;
  isOptionsVisible: boolean;
  isPlaybackPreparing: boolean;
  isPlaylistMutating: boolean;
  loopCard: SavedLoopCard;
  loopIssue: SavedLoopIssue | null;
  onCloseOptions: () => void;
  onEditLoop: (loop: SavedLoopCard['loop']) => void;
  onEditLoopTags: (loop: SavedLoopCard['loop']) => void;
  onOpenLoopPlaylistSelector: (loopId: string) => void;
  onOpenOptions: () => void;
  onPlayLoopSeries?: (loopId: string) => void;
  onToggleCurrentPlayback?: () => void;
  pendingLoopId: string | null;
  playbackIssue: SavedTrackPlaybackIssue | null;
  playbackState: SavedTrackPlaybackState | undefined;
  queuePlayableItemNext: (playableItem: PlayableItem) => void;
  queuePlayableItemUpNext: (playableItem: PlayableItem) => void;
  removeLoop: (loop: SavedLoopCard['loop']) => void;
  selection?: ExplorerRowSelection;
  togglePlayableItemPlayback: (playableItem: PlayableItem) => Promise<void>;
};

export const SavedLoopListRow = ({
  activePlayableItem,
  canMutateLoops,
  canMutatePlaylists,
  canQueueAsNext,
  editingLoopId,
  highlightQuery,
  isOptionsVisible,
  isPlaybackPreparing,
  isPlaylistMutating,
  loopCard,
  loopIssue,
  onCloseOptions,
  onEditLoop,
  onEditLoopTags,
  onOpenLoopPlaylistSelector,
  onOpenOptions,
  onPlayLoopSeries,
  onToggleCurrentPlayback,
  pendingLoopId,
  playbackIssue,
  playbackState,
  queuePlayableItemNext,
  queuePlayableItemUpNext,
  removeLoop,
  selection,
  togglePlayableItemPlayback,
}: SavedLoopListRowProps) => {
  const playableItem = loopCard.playableItem;
  const playbackAction = playableItem
    ? getSavedTrackPlaybackActionCopy({
        activePlayableItem,
        isPreparing: isPlaybackPreparing,
        playableItem,
        playbackState,
      })
    : {
        disabled: true,
        label: 'Unavailable',
      };
  const isPlaybackLoopActive =
    playableItem !== null &&
    isSavedTrackPlaybackActive(activePlayableItem, playableItem);
  const handleTogglePlayback = () => {
    if (!playableItem) {
      return;
    }

    if (isPlaybackLoopActive && onToggleCurrentPlayback) {
      onToggleCurrentPlayback();
      return;
    }

    if (onPlayLoopSeries) {
      onPlayLoopSeries(loopCard.loop.id);
      return;
    }

    void togglePlayableItemPlayback(playableItem);
  };
  const hasLyrics = useHasLyrics(loopCard.loop);
  const recordingCountFor = useRecordingCountFor();
  const offlineSource = playableItem?.source;
  // Re-renders the row so its menu follows the file's offline state.
  useOfflineState(offlineSource?.driveFileId ?? '');
  // The same loop menu as Files, with no view actions (task 2.12).
  const sheetActions = resolveSavedLoopMenu(
    {
      canEditLoop: playableItem !== null,
      canMutateLoops,
      canMutatePlaylists,
      canQueueAsNext,
      hasPlayableItem: playableItem !== null,
      isEditingLoop: editingLoopId === loopCard.loop.id,
      isLoopMutating: pendingLoopId !== null,
      isPendingRemoval: pendingLoopId === loopCard.loop.id,
      isPlaylistMutating,
      loopName: loopCard.loop.name,
      source: playableItem?.source,
      lyrics: createLyricsMenuState({
        hasLyrics,
        id: loopCard.loop.id,
        kind: 'loop',
      }),
      sheetMusic: createSheetMusicMenuState({
        id: loopCard.loop.id,
        kind: 'loop',
      }),
      originalRecording: createOriginalRecordingMenuState({
        id: loopCard.loop.id,
        kind: 'loop',
      }),
      // A loop whose track is gone has no markers to show.
      markers:
        playableItem !== null
          ? createMarkersMenuState({ id: loopCard.loop.id, kind: 'loop' })
          : undefined,
      intro:
        playableItem !== null
          ? createIntroMenuState({
              hasIntro: loopCard.loop.intro !== undefined,
              id: loopCard.loop.id,
              kind: 'loop',
            })
          : undefined,
      recordings: createLoopRecordingsMenuState(
        loopCard.loop.id,
        recordingCountFor,
      ),
      offline: offlineSource
        ? createOfflineMenuState({
            driveFileId: offlineSource.driveFileId,
            id: loopCard.loop.id,
            kind: 'loop',
            modifiedTime: offlineSource.modifiedTime,
          })
        : undefined,
      onAddToPlaylist: () => {
        onOpenLoopPlaylistSelector(loopCard.loop.id);
      },
      onAddToQueue: () => {
        if (playableItem) {
          queuePlayableItemUpNext(playableItem);
        }
      },
      onEditLoop: () => {
        onEditLoop(loopCard.loop);
      },
      onEditTags: () => {
        onEditLoopTags(loopCard.loop);
      },
      onPlayNext: () => {
        if (playableItem) {
          queuePlayableItemNext(playableItem);
        }
      },
      onRemoveFromLibrary: () => {
        removeLoop(loopCard.loop);
      },
    },
    { idPrefix: `loop:${loopCard.loop.id}` },
  );
  const loopMessage =
    getSavedLoopItemIssue(loopIssue, loopCard.loop.id) ??
    loopCard.message ??
    (playableItem
      ? getSavedTrackPlaybackItemIssue(playbackIssue, playableItem)
      : undefined);

  return (
    <>
      <SavedLoopListCard
        disabled={playableItem === null}
        highlightQuery={highlightQuery}
        message={loopMessage}
        onTogglePlayback={handleTogglePlayback}
        overflowTrigger={
          sheetActions.length > 0 ? (
            <OverflowMenuTrigger
              accessibilityLabel={`${loopCard.loop.name} options`}
              onPress={onOpenOptions}
              style={styles.rowOverflowTrigger}
            />
          ) : null
        }
        parentTrackName={loopCard.parentTrack.name}
        playableItem={playableItem}
        presentation={resolveSavedLoopCardPresentation({
          isActive: isPlaybackLoopActive,
          loop: loopCard.loop,
          playbackActionLabel: playbackAction.label,
        })}
        ringDisabled={playbackAction.disabled}
        selection={selection}
        title={loopCard.loop.name}
      />
      <OptionsMenuSheet
        actions={sheetActions.map((action) => {
          return {
            ...action,
            onPress: () => {
              onCloseOptions();
              action.onPress();
            },
          };
        })}
        isVisible={isOptionsVisible}
        onClose={onCloseOptions}
        title={loopCard.loop.name}
      />
    </>
  );
};

const styles = StyleSheet.create({
  rowOverflowTrigger: {
    position: 'relative',
    right: 0,
    top: 0,
  },
});
