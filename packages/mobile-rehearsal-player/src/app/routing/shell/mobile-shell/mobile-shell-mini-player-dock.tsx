import type { PlayableItem } from '@org/audio-library-models';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { AppIcon } from '../../../components/app-icon';
import { PlaybackWaveform } from '../../../components/playback-waveform';
import { useLyricsFor } from '../../../library/components/saved-item-menu/saved-item-availability-context';
import { shouldShowMiniPlayerLyrics } from '../../../library/lyrics/components/lyrics-viewer/model';
import { requestLyricsView } from '../../../library/lyrics/lyrics-view-request';
import { getProgressLineWidth } from '../../../components/playback-waveform/model';
import type { SavedTrackPlaybackState } from '../../../library/playback/utils/saved-track-playback-view-model';
import { getPlaybackToggleControlModel } from '../../playback/playback-toggle-control-model';
import { styles } from '../mobile-shell-styles';
import { PlaybackMarqueeText } from '../playback-marquee-text';
import {
  type MiniPlayerSummary,
  type ShellDestinationKey,
} from '../shell-model';
import { ShellTabBar } from '../shell-tab-bar';
import { appTheme } from '../../../utils/theme';
import { ariaStateProps } from '../../../components/aria-state';
import { dockBleedStyle } from '../dock-bleed';
import { LEFT_TO_RIGHT_LINE_STYLE } from '../../../utils/bidi-isolate';
import { skipActiveLeadIn } from '../../../library/intro/lead-in/active-lead-in';
import { describeLeadInCountLine } from '../../../library/intro/lead-in/lead-in-count-model';
import { LEAD_IN_COUNT_COPY } from '../../../library/intro/lead-in/lead-in-count-pill';
import { useLeadInCount } from '../../../library/intro/lead-in/use-lead-in-count';

const MINI_PLAYER_TOGGLE_ICON_SIZE = 20;

type MobileShellMiniPlayerDockProps = {
  activeDestination: ShellDestinationKey;
  activePlayableItem: PlayableItem | null;
  /** Download progress while web playback fetches the active item. */
  downloadLabel: string | null;
  isPlaybackLoading: boolean;
  isPlaybackToggleDisabled: boolean;
  miniPlayerSummary: MiniPlayerSummary | null;
  onOpenNowPlaying: () => void;
  onSelectDestination: (destination: ShellDestinationKey) => void;
  onTogglePlayback: () => void;
  playbackState: SavedTrackPlaybackState | undefined;
  playbackToggleLabel: string;
};

export const MobileShellMiniPlayerDock = ({
  activeDestination,
  activePlayableItem,
  downloadLabel,
  isPlaybackLoading,
  isPlaybackToggleDisabled,
  miniPlayerSummary,
  onOpenNowPlaying,
  onSelectDestination,
  onTogglePlayback,
  playbackState,
  playbackToggleLabel,
}: MobileShellMiniPlayerDockProps) => {
  const lyricsResolution = useLyricsFor({
    sourceId: activePlayableItem?.sourceId ?? '',
  });
  // While an intro plays, its count shows in the mini-player itself, so the
  // dock keeps its height (track-lead-in 7.8): the line reads the bar and
  // the toggle shows the beat and skips the intro.
  const leadInCount = useLeadInCount();
  const playbackToggleControl = miniPlayerSummary
    ? getPlaybackToggleControlModel({
        playbackToggleLabel,
        title: miniPlayerSummary.title,
      })
    : null;

  return (
    <View style={[styles.bottomDock, dockBleedStyle]}>
      {miniPlayerSummary ? (
        <View style={styles.miniPlayer}>
          <Pressable
            accessibilityLabel={miniPlayerSummary.accessibilityLabel}
            accessibilityRole="button"
            onPress={onOpenNowPlaying}
            style={({ pressed }) => [
              styles.miniPlayerBody,
              pressed ? styles.miniPlayerPressed : null,
            ]}
            testID="mini-player"
          >
            {activePlayableItem ? (
              <PlaybackWaveform
                activePlayableItem={activePlayableItem}
                progressRatio={miniPlayerSummary.waveformProgressRatio}
                style={styles.miniPlayerWaveform}
                variant="mini"
              />
            ) : null}
            <View style={styles.miniPlayerCopy}>
              <PlaybackMarqueeText
                containerStyle={styles.miniPlayerTitleWrap}
                enabled={playbackState === 'playing'}
                style={styles.miniPlayerTitle}
                text={miniPlayerSummary.title}
              />
              <Text
                accessibilityLabel={leadInCount?.accessibilityLabel}
                numberOfLines={1}
                style={[styles.miniPlayerContext, LEFT_TO_RIGHT_LINE_STYLE]}
              >
                {leadInCount
                  ? describeLeadInCountLine(leadInCount)
                  : (downloadLabel ?? miniPlayerSummary.context)}
              </Text>
            </View>
          </Pressable>
          {activePlayableItem &&
          shouldShowMiniPlayerLyrics(lyricsResolution) ? (
            <Pressable
              accessibilityLabel="Show lyrics"
              accessibilityRole="button"
              onPress={() => {
                requestLyricsView({
                  mode: 'peek',
                  sourceId: activePlayableItem.sourceId,
                });
              }}
              style={({ pressed }) => [
                styles.miniPlayerLyricsButton,
                pressed ? styles.miniPlayerPressed : null,
              ]}
            >
              <AppIcon
                color={appTheme.colors.accentText}
                name="text-align-left"
                size={MINI_PLAYER_TOGGLE_ICON_SIZE}
              />
            </Pressable>
          ) : null}
          {leadInCount ? (
            <Pressable
              accessibilityLabel={LEAD_IN_COUNT_COPY.skip}
              accessibilityRole="button"
              onPress={skipActiveLeadIn}
              style={({ pressed }) => [
                styles.miniPlayerActionButton,
                styles.miniPlayerLeadInBeat,
                pressed ? styles.miniPlayerPressed : null,
              ]}
            >
              <Text selectable={false} style={styles.miniPlayerLeadInBeatText}>
                {leadInCount.ring}
              </Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityLabel={
                playbackToggleControl?.accessibilityLabel ??
                'Play current playback'
              }
              accessibilityRole="button"
              accessibilityState={{
                disabled: isPlaybackToggleDisabled,
                selected: playbackToggleControl?.selected ?? false,
              }}
              {...ariaStateProps({
                disabled: isPlaybackToggleDisabled,
                selected: playbackToggleControl?.selected ?? false,
              })}
              disabled={isPlaybackToggleDisabled}
              onPress={onTogglePlayback}
              style={({ pressed }) => [
                styles.miniPlayerActionButton,
                pressed && !isPlaybackToggleDisabled
                  ? styles.miniPlayerPressed
                  : null,
                isPlaybackToggleDisabled
                  ? styles.miniPlayerActionDisabled
                  : null,
              ]}
            >
              {isPlaybackLoading ? (
                <ActivityIndicator color={appTheme.colors.accentText} />
              ) : (
                <AppIcon
                  color={appTheme.colors.accentText}
                  name={playbackToggleControl?.iconName ?? 'play'}
                  size={MINI_PLAYER_TOGGLE_ICON_SIZE}
                />
              )}
            </Pressable>
          )}
          {/* Progress only, not a scrubber: it ignores touches. */}
          <View
            pointerEvents="none"
            style={[
              styles.miniPlayerProgressLine,
              {
                width: getProgressLineWidth(
                  miniPlayerSummary.waveformProgressRatio,
                ),
              },
            ]}
            testID="mini-player-progress-line"
          />
        </View>
      ) : null}
      <ShellTabBar
        activeDestination={activeDestination}
        onSelectDestination={onSelectDestination}
      />
    </View>
  );
};
