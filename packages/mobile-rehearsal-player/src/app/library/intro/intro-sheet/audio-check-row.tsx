import { MIN_ANALYSIS_CONFIDENCE } from '@org/audio-library-models';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import type { IntroAnalysisStage } from '../analysis/intro-analysis-job';
import type { IntroAnalysisState } from '../analysis/use-intro-analysis';
import { introSheetStyles } from './intro-controls';
import { formatTrimMs } from './start-point';

const STAGE_LINES: Record<IntroAnalysisStage, string> = {
  decoding: 'Reading the track',
  downloading: 'Getting the track',
  listening: 'Finding the beat',
};

/** What the row says once the check has finished, if anything. */
export const describeAudioCheck = (
  state: IntroAnalysisState,
  fromMs: number,
): { line: string; action: string } | null => {
  if (state.status === 'idle') {
    return { action: 'Check the audio', line: '' };
  }

  if (state.status === 'running') {
    return null;
  }

  const { outcome } = state;

  if (outcome.kind === 'failed') {
    return { action: 'Try again', line: 'The audio could not be checked.' };
  }

  if (
    outcome.kind === 'none' ||
    (outcome.analysis.confidence ?? 0) < MIN_ANALYSIS_CONFIDENCE
  ) {
    return {
      action: 'Check again',
      line: 'The audio check found no clear beat, so tapping the tempo will work better.',
    };
  }

  return outcome.analysis.startMs === fromMs
    ? null
    : {
        action: 'Check again',
        line: `The audio check listened from ${formatTrimMs(outcome.analysis.startMs).replace(/^Starts at /, '')}. The start point has moved since.`,
      };
};

/**
 * The audio check's progress and its `Stop` (track-lead-in task 4.4). Its
 * reading shows as the `Audio check` card under `Where the tempo came from`.
 */
export const AudioCheckRow = ({
  fromMs,
  onRun,
  onStop,
  state,
}: {
  /** The start point now, which a new check would listen from. */
  fromMs: number;
  onRun: () => void;
  onStop: () => void;
  state: IntroAnalysisState;
}) => {
  if (state.status === 'running') {
    return (
      <View accessibilityLiveRegion="polite" style={[styles.row, styles.card]}>
        <ActivityIndicator color={appTheme.colors.accentText} />
        <View style={styles.text}>
          <Text style={styles.title}>Checking the audio</Text>
          <Text style={introSheetStyles.helper}>
            {`${STAGE_LINES[state.stage]} in the 30 s after the start point…`}
          </Text>
        </View>
        <OutlinedActionButton
          accessibilityLabel="Stop the audio check"
          label="Stop"
          onPress={onStop}
        />
      </View>
    );
  }

  const finished = describeAudioCheck(state, fromMs);

  if (!finished) {
    return null;
  }

  return (
    <View style={introSheetStyles.section}>
      {finished.line ? (
        <Text style={introSheetStyles.helper}>{finished.line}</Text>
      ) : null}
      <OutlinedActionButton
        accessibilityHint="Listens to 30 s of the track to suggest a tempo and its first beat"
        icon="waveform"
        label={finished.action}
        onPress={onRun}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: appTheme.colors.surfaceRaised,
    borderRadius: appTheme.radius.md,
    padding: appTheme.space.md,
  },
  row: { alignItems: 'center', flexDirection: 'row', gap: appTheme.space.sm },
  text: { flex: 1, gap: appTheme.space.xs },
  title: { color: appTheme.colors.text, fontSize: 15 },
});
