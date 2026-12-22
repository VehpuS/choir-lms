import type { PlayableItem } from '@org/audio-library-models';
import { useMemo, useState, type Dispatch } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { resolvePlaybackWaveformBars } from '../../../components/playback-waveform/model';
import { MIN_BAR_HEIGHT } from '../../../components/playback-waveform/variants';
import {
  WAVEFORM_HANDLE_BADGE_HEIGHT,
  WaveformHandle,
} from '../../../components/playback-waveform/waveform-handle';
import { appTheme } from '../../../utils/theme';
import {
  useWaveformPeaks,
  useWaveformPeaksPending,
} from '../../playback/waveform-peaks/use-waveform-peaks';
import { IntroSectionTitle, introSheetStyles } from './intro-controls';
import type { IntroDraft, IntroDraftAction } from './model';
import {
  clampTrimMs,
  formatNudge,
  formatTrimMs,
  TRIM_DRAG_STEP_MS,
  TRIM_NUDGES_MS,
  trimFromRatio,
  trimWindowMs,
} from './start-point';

const { colors, radius, space } = appTheme;
const BAR_COUNT = 72;
const BAR_AREA_HEIGHT = 80;
const WAVEFORM_HEIGHT = 120;
const PERCENT = 100;

export type StartPointTrack = { durationMs: number; item: PlayableItem };

type StartPointSectionProps = {
  dispatch: Dispatch<IntroDraftAction>;
  draft: IntroDraft;
  /** The audio check's first beat, for `Align to first beat`. */
  firstBeatMs?: number;
  /** Plays the last bar of the edited intro into the music. */
  onPreview?: () => void;
  /** What `Preview` plays, shown under its button. */
  previewDescription?: string;
  track: StartPointTrack;
};

/**
 * `Start point` (track-lead-in task 4.3, design §10): the first seconds of the
 * track with one handle, the part before it dimmed, the time and the nudges.
 */
export const StartPointSection = ({
  dispatch,
  draft,
  firstBeatMs,
  onPreview,
  previewDescription,
  track,
}: StartPointSectionProps) => {
  const { durationMs, item } = track;
  const trimMs = draft.trimStartMs ?? 0;
  // The window is chosen when the sheet opens, so it holds still while dragging.
  const [windowMs] = useState(() => trimWindowMs(durationMs, trimMs));
  const [width, setWidth] = useState(0);
  const peaks = useWaveformPeaks(item.source);
  const isAnalyzing = useWaveformPeaksPending(item.source);
  const bars = useMemo(
    () =>
      resolvePlaybackWaveformBars({
        barCount: BAR_COUNT,
        item: { ...item, range: { endMs: windowMs, startMs: 0 } },
        peaks,
      }),
    [item, peaks, windowMs],
  );
  const ratio = windowMs > 0 ? Math.min(1, trimMs / windowMs) : 0;
  const setTrim = (ms: number) => {
    dispatch({ ms: clampTrimMs(ms, durationMs), type: 'trim-set' });
  };

  if (durationMs <= 0 || windowMs <= 0) {
    return null;
  }

  return (
    <View style={introSheetStyles.section}>
      <IntroSectionTitle title="Start point" />
      <Text style={introSheetStyles.helper}>
        Where the track starts after the intro. The file is not changed, and
        playing from the beginning without the intro still starts at 0.
      </Text>
      <View
        onLayout={(event: LayoutChangeEvent) => {
          setWidth(event.nativeEvent.layout.width);
        }}
        style={styles.waveform}
      >
        {isAnalyzing ? (
          <View
            accessibilityLabel="Loading waveform…"
            accessibilityLiveRegion="polite"
            accessible
            style={styles.loading}
          >
            <ActivityIndicator color={colors.accentText} />
          </View>
        ) : null}
        <View pointerEvents="none" style={styles.barRow}>
          {bars.map((amplitude, index) => (
            <View
              key={index}
              style={[
                styles.bar,
                {
                  backgroundColor:
                    (index + 1) / bars.length > ratio
                      ? colors.accent
                      : colors.divider,
                  height: Math.max(
                    MIN_BAR_HEIGHT.scrubber,
                    Math.round(amplitude * BAR_AREA_HEIGHT),
                  ),
                },
              ]}
            />
          ))}
        </View>
        <View
          pointerEvents="none"
          style={[styles.dimmed, { width: `${ratio * PERCENT}%` }]}
        />
        <WaveformHandle
          badge="Start"
          name="Start point"
          onDrag={(next) => {
            setTrim(trimFromRatio(next, windowMs, durationMs));
          }}
          onNudge={(direction) => {
            setTrim(trimMs + direction * TRIM_DRAG_STEP_MS);
          }}
          ratio={ratio}
          width={width}
        />
      </View>
      <Text accessibilityLiveRegion="polite" style={styles.time}>
        {formatTrimMs(trimMs)}
      </Text>
      <View style={styles.nudges}>
        {TRIM_NUDGES_MS.map((deltaMs) => (
          <OutlinedActionButton
            accessibilityLabel={`${deltaMs > 0 ? 'Later' : 'Earlier'} by ${Math.abs(deltaMs)} milliseconds`}
            key={deltaMs}
            label={formatNudge(deltaMs)}
            onPress={() => {
              setTrim(trimMs + deltaMs);
            }}
          />
        ))}
      </View>
      <View style={styles.nudges}>
        {firstBeatMs === undefined ? null : (
          <OutlinedActionButton
            accessibilityHint="Moves the start point to the first beat the audio check found"
            disabled={clampTrimMs(firstBeatMs, durationMs) === trimMs}
            label="Align to first beat"
            onPress={() => {
              setTrim(firstBeatMs);
            }}
          />
        )}
        {onPreview ? (
          <OutlinedActionButton
            accessibilityHint={previewDescription}
            label="Preview"
            onPress={onPreview}
          />
        ) : null}
      </View>
      {onPreview && previewDescription ? (
        <Text style={introSheetStyles.helper}>{previewDescription}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    borderRadius: 2,
    flex: 1,
    marginHorizontal: 0.5,
    maxWidth: 3,
  },
  barRow: {
    alignItems: 'center',
    flexDirection: 'row',
    height: BAR_AREA_HEIGHT,
    justifyContent: 'space-between',
  },
  dimmed: {
    backgroundColor: colors.scrim,
    borderRadius: radius.md,
    bottom: 0,
    left: 0,
    position: 'absolute',
    top: WAVEFORM_HANDLE_BADGE_HEIGHT + space.xs,
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nudges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  time: { color: colors.text, fontSize: 15 },
  waveform: { height: WAVEFORM_HEIGHT, justifyContent: 'flex-end' },
});
