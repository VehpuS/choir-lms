import {
  createTrackPlayableItem,
  getSourceDisplayDurationMs,
} from '@org/audio-library-models';
import { StyleSheet, Text, View } from 'react-native';

import { AccessChip } from '../../drive/components/access-chip';
import { getSourceAccessChip } from '../../drive/utils/drive-access-copy';
import { AppIcon } from '../../../components/app-icon';
import { useRevealHighlight } from '../../saved-rehearsal-library/use-reveal-highlight';

import { EqualizerMark } from '../../../components/equalizer-mark';
import { OverflowMenuTrigger } from '../../../components/overflow-menu-trigger';
import { RowMetaLine } from '../../../components/row-meta-line';
import { RowPreparingIndicator } from '../../../components/row-preparing-indicator';
import { appTheme } from '../../../utils/theme';
import {
  formatLengthLabel,
  getSourceStatusMessage,
} from '../../drive/utils/drive-library-view-model';
import {
  getSavedTrackPlaybackItemIssue,
  isSavedTrackPlaybackActive,
} from '../../playback/utils/saved-track-playback-view-model';
import { SearchHighlightedText } from '../../search/components/search-highlighted-text';
import { createSourceOfflineMenuState } from '../../offline/offline-menu-action';
import { resolveOfflineRowLeading } from '../../offline/offline-row-mark';
import { useOfflineState } from '../../offline/offline-state';
import { getSavedRehearsalLibrarySourceIssue } from '../../saved-rehearsal-library/view-model';
import { ExplorerListRow } from '../explorer';
import type { ExplorerRowSelection } from '../explorer/model';
import { OptionsMenuSheet } from '../options-menu-sheet';
import { createLyricsMenuState } from '../../lyrics/utils/lyrics-menu-action';
import { createIntroMenuState } from '../../intro/intro-menu-action';
import { createMarkersMenuState } from '../../markers/utils/markers-menu-action';
import { createSourceRecordingsMenuState } from '../../recording/recordings-menu-action';
import { createSheetMusicMenuState } from '../../sheet-music/utils/sheet-music-menu-action';
import { createOriginalRecordingMenuState } from '../../original-recording/original-recording-menu-action';
import {
  useHasLyrics,
  useRecordingCountFor,
} from '../saved-item-menu/saved-item-availability-context';
import { resolveSavedTrackMenu } from '../saved-item-menu/saved-item-menus';
import { SavedTrackMenuProvenance } from '../saved-item-menu/saved-track-menu-provenance';
import {
  formatTracksRowIndex,
  formatTracksRowMeta,
} from './browse-source-row-model';
import type { SavedRehearsalLibrarySectionProps } from './types';

export type BrowseSourceRowSharedProps = Pick<
  SavedRehearsalLibrarySectionProps,
  | 'activePlayableItem'
  | 'canMutateLibrary'
  | 'canMutateLoops'
  | 'canMutatePlaylists'
  | 'isPlaybackPreparing'
  | 'playbackIssue'
  | 'playbackState'
  | 'queuePlayableItemNext'
  | 'queuePlayableItemUpNext'
  | 'originalLocationActions'
  | 'removeSource'
  | 'savedLibraryIssue'
  | 'toggleSourcePlayback'
> & {
  canQueueAsNext: boolean;
  canReconnectSource: boolean;
  /** Session-level fault: the global banner speaks, so the row stays quiet. */
  isDriveSessionDisconnected: boolean;
  onReconnectSource: () => void;
  isLoopMutating: boolean;
  isPlaylistMutating: boolean;
  isSavedLibraryMutating: boolean;
  onOpenLoopBuilderForSource: SavedRehearsalLibrarySectionProps['openLoopBuilderForSource'];
  onOpenSourceTagEditor: (
    source: SavedRehearsalLibrarySectionProps['savedLibrarySources'][number],
  ) => void;
  onRenameSource: (
    source: SavedRehearsalLibrarySectionProps['savedLibrarySources'][number],
  ) => void;
  openTrackLoopView: (sourceId: string) => void;
  openSourcePlaylistSelector: (sourceId: string) => void;
  pendingLoopBuilderSourceId: string | null;
  pendingSourceId: string | null;
  searchQuery: string | null;
};

type BrowseSourceRowProps = BrowseSourceRowSharedProps & {
  index: number;
  isMenuOpen: boolean;
  loopCount: number;
  onCloseMenu: () => void;
  onOpenMenu: () => void;
  /** Selection wiring from the view's selection mode. */
  selection?: ExplorerRowSelection;
  source: SavedRehearsalLibrarySectionProps['savedLibrarySources'][number];
};

// Row anatomy from screen 1c: a mono index, title over tags / loop count, the
// equalizer mark while playing, a mono duration, and the overflow trigger.
export const BrowseSourceRow = ({
  activePlayableItem,
  canMutateLibrary,
  canMutateLoops,
  canMutatePlaylists,
  canQueueAsNext,
  canReconnectSource,
  index,
  isDriveSessionDisconnected,
  isLoopMutating,
  isMenuOpen,
  isPlaylistMutating,
  isSavedLibraryMutating,
  loopCount,
  onCloseMenu,
  onOpenLoopBuilderForSource,
  onOpenMenu,
  onOpenSourceTagEditor,
  onReconnectSource,
  onRenameSource,
  openSourcePlaylistSelector,
  originalLocationActions,
  openTrackLoopView,
  pendingLoopBuilderSourceId,
  pendingSourceId,
  playbackIssue,
  playbackState,
  queuePlayableItemNext,
  queuePlayableItemUpNext,
  removeSource,
  savedLibraryIssue,
  searchQuery,
  selection,
  source,
  toggleSourcePlayback,
}: BrowseSourceRowProps) => {
  const trackPlayableItem = createTrackPlayableItem(source);
  const reveal = useRevealHighlight(source.id);
  const hasLyrics = useHasLyrics({ sourceId: source.id });
  const recordingCountFor = useRecordingCountFor();
  const isActive = isSavedTrackPlaybackActive(
    activePlayableItem,
    trackPlayableItem,
  );
  const isPlaying = isActive && playbackState === 'playing';
  const isAvailable = source.availability.status === 'available';
  const offlineState = useOfflineState(source.driveFileId);
  // File-level reasons get a short chip; the full sentence stays in the menu.
  // While the session is disconnected neither shows, the banner covers it.
  // A track that stays available (its audio is stored on this device) plays
  // without the session, so it does not show as disconnected.
  const isSourceDisconnected = isDriveSessionDisconnected && !isAvailable;
  const accessChip = isSourceDisconnected ? null : getSourceAccessChip(source);
  const availabilityMessage =
    isSourceDisconnected || accessChip
      ? undefined
      : getSourceStatusMessage(source);
  const statusMessage =
    getSavedRehearsalLibrarySourceIssue(savedLibraryIssue, source, 'remove') ??
    getSavedRehearsalLibrarySourceIssue(savedLibraryIssue, source, 'offline') ??
    getSavedTrackPlaybackItemIssue(playbackIssue, trackPlayableItem) ??
    availabilityMessage;
  const durationLabel = formatLengthLabel(getSourceDisplayDurationMs(source));
  // The same track menu as Files; its only view action is `Rename`, since the
  // other view actions act on a Files link (task 2.12).
  const sheetActions = resolveSavedTrackMenu(
    {
      canMutateLibrary,
      canMutateLoops,
      canMutatePlaylists,
      canQueueAsNext,
      canReconnect: canReconnectSource,
      isLoopBuilderPreparing: pendingLoopBuilderSourceId !== null,
      isLoopMutating,
      isPendingLoopSource: pendingLoopBuilderSourceId === source.id,
      isPendingRemoval: pendingSourceId === source.id,
      isPlaylistMutating,
      isSavedLibraryMutating,
      loopCount,
      lyrics: createLyricsMenuState({
        hasLyrics,
        id: source.id,
        kind: 'track',
      }),
      sheetMusic: createSheetMusicMenuState({ id: source.id, kind: 'track' }),
      originalRecording: createOriginalRecordingMenuState({
        id: source.id,
        kind: 'track',
      }),
      markers: createMarkersMenuState({ id: source.id, kind: 'track' }),
      intro: createIntroMenuState({
        hasIntro: source.intro !== undefined,
        id: source.id,
        kind: 'track',
      }),
      recordings: createSourceRecordingsMenuState(source, recordingCountFor),
      offline: createSourceOfflineMenuState(source),
      onAddToPlaylist: () => {
        openSourcePlaylistSelector(source.id);
      },
      onAddToQueue: () => {
        queuePlayableItemUpNext(trackPlayableItem);
      },
      onEditTags: () => {
        onOpenSourceTagEditor(source);
      },
      onMakeLoop: () => {
        onOpenLoopBuilderForSource(source);
      },
      onOpenInGoogleDrive: () => {
        originalLocationActions.openSourceInGoogleDrive(source);
      },
      onPlayNext: () => {
        queuePlayableItemNext(trackPlayableItem);
      },
      onReconnect: onReconnectSource,
      onRemoveFromLibrary: () => {
        removeSource(source);
      },
      onShowInAdd: () => {
        originalLocationActions.showSourceInAdd(source);
      },
      onViewTrackLoops: () => {
        openTrackLoopView(source.id);
      },
      pendingSourceLocationAction:
        originalLocationActions.pendingSourceLocationAction,
      source,
    },
    {
      idPrefix: `track:${source.id}`,
      viewActions: [
        {
          disabled: !canMutateLibrary || isSavedLibraryMutating,
          id: `track:${source.id}:rename`,
          label: 'Rename',
          onPress: () => {
            onRenameSource(source);
          },
          tone: 'secondary',
        },
      ],
    },
  );

  return (
    <View
      ref={reveal.ref}
      style={reveal.isHighlighted ? styles.revealed : undefined}
    >
      <ExplorerListRow
        actions={
          <>
            {isSourceDisconnected ? (
              <View style={styles.sessionIcon}>
                <AppIcon
                  color={appTheme.colors.textFaint}
                  name="cloud-slash"
                  size={SESSION_ICON_SIZE}
                />
              </View>
            ) : accessChip ? (
              <AccessChip chip={accessChip} />
            ) : null}
            {isPlaying ? <EqualizerMark style={styles.equalizer} /> : null}
            {durationLabel ? (
              <Text style={styles.duration}>{durationLabel}</Text>
            ) : null}
          </>
        }
        // Selection can still pick an unavailable row, for removal. A
        // disconnected row stays pressable: it opens Reconnect.
        disabled={
          !isAvailable &&
          !selection?.isActive &&
          !(isSourceDisconnected && canReconnectSource)
        }
        dimmed={isSourceDisconnected}
        leadingIcon={
          <Text
            style={[styles.index, isActive ? styles.indexActive : undefined]}
          >
            {formatTracksRowIndex(index)}
          </Text>
        }
        message={
          pendingLoopBuilderSourceId === source.id ? (
            <RowPreparingIndicator label="Preparing loop…" />
          ) : statusMessage ? (
            <Text numberOfLines={2} style={styles.rowMessage}>
              {statusMessage}
            </Text>
          ) : null
        }
        metadata={
          <RowMetaLine
            leading={resolveOfflineRowLeading(offlineState)}
            text={formatTracksRowMeta({ loopCount, source })}
          />
        }
        onPress={() => {
          if (isSourceDisconnected) {
            onReconnectSource();
            return;
          }

          void toggleSourcePlayback(source);
        }}
        selection={selection}
        overflowTrigger={
          sheetActions.length > 0 ? (
            <OverflowMenuTrigger
              accessibilityLabel={`${source.name} options`}
              onPress={onOpenMenu}
              style={styles.rowOverflowTrigger}
            />
          ) : null
        }
        title={
          <SearchHighlightedText
            numberOfLines={1}
            query={searchQuery}
            style={[styles.rowTitle, isActive ? styles.rowTitleActive : null]}
            text={source.name}
          />
        }
      />
      <OptionsMenuSheet
        actions={sheetActions.map((action) => {
          return {
            ...action,
            onPress: () => {
              onCloseMenu();
              action.onPress();
            },
          };
        })}
        isVisible={isMenuOpen}
        onClose={onCloseMenu}
        title={source.name}
      >
        <SavedTrackMenuProvenance source={source} />
      </OptionsMenuSheet>
    </View>
  );
};

// Fills the explorer's 20pt leading slot; right-aligned so 9 and 10 line up.
const INDEX_COLUMN_WIDTH = 20;
const EQUALIZER_GAP = 10;
const SESSION_ICON_SIZE = 16;
const SESSION_ICON_GAP = 10;

const styles = StyleSheet.create({
  duration: {
    ...appTheme.type.timecode,
    fontSize: 12,
  },
  equalizer: {
    width: undefined,
    marginRight: EQUALIZER_GAP,
  },
  index: {
    width: INDEX_COLUMN_WIDTH,
    color: appTheme.colors.textFaint,
    fontFamily: appTheme.fontFamily.mono,
    fontSize: 12,
    textAlign: 'right',
  },
  sessionIcon: { marginRight: SESSION_ICON_GAP },
  revealed: { backgroundColor: appTheme.colors.accentRegionFill },
  indexActive: { color: appTheme.colors.accentText },
  rowMessage: {
    color: appTheme.colors.danger,
    fontSize: 12,
    lineHeight: 17,
  },
  rowOverflowTrigger: {
    position: 'relative',
    right: 0,
    top: 0,
  },
  rowTitle: {
    ...appTheme.type.rowTitle,
    color: appTheme.colors.text,
  },
  rowTitleActive: { color: appTheme.colors.accentText },
});
