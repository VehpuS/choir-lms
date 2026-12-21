import { CompositeLoadingSlot } from '../../../library/composite/loading/composite-loading-slot';
import { CompositeMixPanel } from '../../../library/composite/mix/composite-mix-panel';
import { RecordingMixPanel } from '../../../library/recording/overlay/recording-mix-panel';
import { RecordingOverlayNotice } from '../../../library/recording/overlay/recording-overlay-notice';
import type {
  PlayableItem,
  RehearsalQueueMode,
  RepeatMode,
} from '@org/audio-library-models';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { AppIcon } from '../../../components/app-icon';
import { FadedRule } from '../../../components/faded-rule';
import { SurfaceIconButton } from '../../../components/surface-icon-button';
import { LyricsSection } from '../../../library/lyrics/components/lyrics-section';
import { OptionsMenuSheet } from '../../../library/components/options-menu-sheet';
import { PracticeToolsControl } from '../../../library/practice-tools/practice-tools-control';
import { PLAYBACK_PRACTICE_TOOLS_LABEL } from '../../../library/practice-tools/practice-tools-model';
import { appTheme } from '../../../utils/theme';
import type {
  NowPlayingSurfaceSummary,
  UpNextSurfaceSummary,
} from '../../shell/shell-model';
import {
  NowPlayingTimeline,
  PlaybackPracticeRow,
  PlaybackVolumeRow,
} from './now-playing-controls';
import { useNowPlayingMenuActions } from './use-now-playing-menu-actions';
import type { PlaybackShapingControls } from '../shaping/shaping-surface-model';
import { nowPlayingStyles as styles } from './styles';
import { NowPlayingTransportRow } from './now-playing-transport-row';
import { darkScrollbarStyle } from '../../../components/dark-scrollbar';
import { LEFT_TO_RIGHT_LINE_STYLE } from '../../../utils/bidi-isolate';
import { LeadInCountHost } from '../../../library/intro/lead-in/lead-in-count-card';
import { YouTubePlayerSlot } from '../../../library/youtube/player/youtube-player-slot';

const LOOP_CHIP_ICON_SIZE = 16;

type NowPlayingSurfaceProps = {
  shaping: Pick<
    PlaybackShapingControls,
    'canShapePitch' | 'effective' | 'pitchUnavailableReason'
  >;
  activePlayableItem: PlayableItem;
  activeQueueMode: RehearsalQueueMode | null;
  activeRepeatMode: RepeatMode | null;
  canSeekActivePlayback: boolean;
  canSkipNextItem: boolean;
  canSkipPreviousItem: boolean;
  downloadLabel: string | null;
  isPlaybackLoading: boolean;
  isPlaybackToggleDisabled: boolean;
  onAdjustPlaybackVolume: (volumeLevel: number) => void;
  onClose: () => void;
  onEditActiveLoop: (loopId: string) => void;
  onOpenShaping: () => void;
  onSeekBackward: () => void;
  onSeekForward: () => void;
  onSeekToPosition: (positionSeconds: number) => void;
  /** `Restart`, held for half a second (track-lead-in 7.1). */
  onBackToStart: () => void;
  onSelectQueueMode: (mode: RehearsalQueueMode) => void;
  onSelectRepeatMode: (mode: RepeatMode) => void;
  onShowQueue: () => void;
  onSkipNextItem: () => void;
  onSkipPreviousItem: () => void;
  onTogglePlayback: () => void;
  playbackPositionSeconds: number;
  playbackToggleLabel: string;
  playbackVolumeLevel: number;
  /**
   * `column` is the left half of the wide-short playback view: no grabber,
   * no Show queue button, and without the lyrics and a composite's mix, which
   * are tabs on the right.
   */
  layout?: 'sheet' | 'column';
  queueSummary: UpNextSurfaceSummary | null;
  summary: NowPlayingSurfaceSummary;
};

// A saved loop's chip opens the loop editor for it; a preview or other range
// has nothing to edit, so its chip stays a plain readout.
const LoopRangeChip = ({
  loopRange,
  onEdit,
}: {
  loopRange: NonNullable<NowPlayingSurfaceSummary['loopRange']>;
  onEdit?: () => void;
}) => {
  return (
    <Pressable
      accessibilityHint={onEdit ? 'Opens the loop editor' : undefined}
      accessibilityLabel={
        onEdit
          ? `Edit ${loopRange.accessibilityLabel.toLowerCase()}`
          : loopRange.accessibilityLabel
      }
      accessibilityRole={onEdit ? 'button' : undefined}
      accessible
      disabled={!onEdit}
      onPress={onEdit}
      style={({ pressed }) => [
        styles.loopChip,
        pressed && onEdit ? styles.pressed : null,
      ]}
    >
      <AppIcon
        color={appTheme.colors.accentText}
        name="repeat"
        size={LOOP_CHIP_ICON_SIZE}
      />
      <Text style={styles.loopChipText}>{loopRange.label}</Text>
    </Pressable>
  );
};

const TitleBlock = ({
  downloadLabel,
  isCompact,
  onEditLoop,
  summary,
}: {
  downloadLabel: string | null;
  /** One line for the title: the column has little height to spare. */
  isCompact: boolean;
  onEditLoop?: () => void;
  summary: NowPlayingSurfaceSummary;
}) => {
  return (
    <View style={styles.titleBlock}>
      <Text numberOfLines={isCompact ? 1 : 2} style={styles.title}>
        {summary.title}
      </Text>
      {summary.collectionLabel ? (
        <Text
          numberOfLines={1}
          style={[styles.contextText, LEFT_TO_RIGHT_LINE_STYLE]}
        >
          {summary.collectionLabel}
        </Text>
      ) : null}
      {summary.shapingLabel ? (
        <Text numberOfLines={1} style={styles.contextText}>
          {summary.shapingLabel}
        </Text>
      ) : null}
      {downloadLabel ? (
        <Text numberOfLines={1} style={styles.downloadText}>
          {downloadLabel}
        </Text>
      ) : null}
      {summary.loopRange ? (
        <LoopRangeChip loopRange={summary.loopRange} onEdit={onEditLoop} />
      ) : null}
    </View>
  );
};

export const NowPlayingSurface = (props: NowPlayingSurfaceProps) => {
  const { summary } = props;
  const isColumn = props.layout === 'column';
  const [isMenuVisible, setIsMenuVisible] = useState(false);
  const menuActions = useNowPlayingMenuActions({
    activePlayableItem: props.activePlayableItem,
    closeMenu: () => {
      setIsMenuVisible(false);
    },
    playbackPositionSeconds: props.playbackPositionSeconds,
  });
  const timeline = (
    <NowPlayingTimeline
      activePlayableItem={props.activePlayableItem}
      canSeekActivePlayback={props.canSeekActivePlayback}
      onSeekToPosition={props.onSeekToPosition}
      onBackToStart={props.onBackToStart}
      playbackPositionSeconds={props.playbackPositionSeconds}
      progressRatio={summary.waveformProgressRatio}
    />
  );

  return (
    <View style={isColumn ? styles.column : styles.sheet}>
      {isColumn ? null : <View style={styles.grabber} />}
      <View style={styles.header}>
        {/* The status stands in for a title: the sheet says what it is by its content. */}
        <Text
          numberOfLines={1}
          style={[styles.statusKicker, styles.headerStatus]}
        >
          {summary.statusLabel}
        </Text>
        <View style={styles.headerActions}>
          {!isColumn &&
          summary.supportsQueueNavigation &&
          props.queueSummary ? (
            <SurfaceIconButton
              accessibilityLabel="Show queue"
              icon="view-list"
              onPress={props.onShowQueue}
            />
          ) : null}
          <PracticeToolsControl
            isOverPlaybackView
            menuPlacement={
              isColumn
                ? styles.practiceToolsMenuColumn
                : styles.practiceToolsMenu
            }
            renderTrigger={({ isActive, isExpanded, onPress }) => (
              <SurfaceIconButton
                accessibilityLabel={PLAYBACK_PRACTICE_TOOLS_LABEL}
                expanded={isExpanded}
                icon="practice-tools"
                onPress={onPress}
                selected={isActive}
              />
            )}
          />
          {menuActions.length > 0 ? (
            <SurfaceIconButton
              accessibilityLabel="More actions"
              icon="dots-vertical"
              onPress={() => {
                setIsMenuVisible(true);
              }}
            />
          ) : null}
          <SurfaceIconButton
            accessibilityLabel="Dismiss playback"
            icon="chevron-down"
            onPress={props.onClose}
          />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={
          isColumn ? styles.bodyContentColumn : styles.bodyContent
        }
        style={[darkScrollbarStyle, isColumn ? styles.bodyFill : styles.body]}
      >
        <TitleBlock
          downloadLabel={props.downloadLabel}
          isCompact={isColumn}
          onEditLoop={
            // A recording's loop is locked while it plays (design Decision 11).
            props.activePlayableItem.loopId &&
            !props.activePlayableItem.recordingId
              ? () => {
                  props.onEditActiveLoop(props.activePlayableItem.loopId ?? '');
                }
              : undefined
          }
          summary={summary}
        />
        <YouTubePlayerSlot item={props.activePlayableItem} />
        {props.activePlayableItem.recordingId ? (
          <>
            <RecordingOverlayNotice />
            <RecordingMixPanel />
          </>
        ) : null}

        {props.activePlayableItem.kind === 'composite' ? (
          <CompositeLoadingSlot
            compositeId={props.activePlayableItem.source.id}
          >
            {timeline}
          </CompositeLoadingSlot>
        ) : (
          timeline
        )}

        <LeadInCountHost />

        <NowPlayingTransportRow
          canSeekActivePlayback={props.canSeekActivePlayback}
          canSkipNextItem={props.canSkipNextItem}
          canSkipPreviousItem={props.canSkipPreviousItem}
          isPlaybackLoading={props.isPlaybackLoading}
          isPlaybackToggleDisabled={props.isPlaybackToggleDisabled}
          onSeekBackward={props.onSeekBackward}
          onSeekForward={props.onSeekForward}
          onSkipNextItem={props.onSkipNextItem}
          onSkipPreviousItem={props.onSkipPreviousItem}
          onTogglePlayback={props.onTogglePlayback}
          playbackToggleLabel={props.playbackToggleLabel}
          supportsQueueNavigation={summary.supportsQueueNavigation}
          title={summary.title}
        />

        {!isColumn && props.activePlayableItem.kind === 'composite' ? (
          <CompositeMixPanel compositeId={props.activePlayableItem.source.id} />
        ) : null}

        <FadedRule />
        {props.activeRepeatMode ? (
          <PlaybackPracticeRow
            // Repeat and shuffle only change the session, so they stay usable
            // while the current item is still loading (8.33).
            isDisabled={
              props.isPlaybackToggleDisabled && !props.isPlaybackLoading
            }
            onOpenShaping={props.onOpenShaping}
            onSelectQueueMode={props.onSelectQueueMode}
            onSelectRepeatMode={props.onSelectRepeatMode}
            queueMode={props.activeQueueMode}
            repeatMode={props.activeRepeatMode}
            shaping={props.shaping}
          />
        ) : null}
        <PlaybackVolumeRow
          onSetPlaybackVolume={props.onAdjustPlaybackVolume}
          volumeLevel={props.playbackVolumeLevel}
        />
        {isColumn ? null : <LyricsSection item={props.activePlayableItem} />}
      </ScrollView>
      <OptionsMenuSheet
        actions={menuActions}
        isVisible={isMenuVisible}
        onClose={() => {
          setIsMenuVisible(false);
        }}
        title={summary.title}
      />
    </View>
  );
};
