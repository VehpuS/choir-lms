import { StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { savedPlaylistSectionStyles } from '../../components/saved-playlist-section-styles';
import { describeSaveProgress } from './save-progress-labels';
import type { SaveQueueSnapshot } from './save-queue-types';

const { colors, space, type } = appTheme;
const PROGRESS_LINE_HEIGHT = 4;
const PERCENT = 100;

export const SAVE_PROGRESS_TITLE = 'Keeping files offline';
export const STOP_SAVE_LABEL = 'Stop';
export const SAVE_PROGRESS_BAR_LABEL = 'Offline save progress';

type SaveProgressViewProps = {
  onStop: () => void;
  snapshot: SaveQueueSnapshot;
};

/**
 * A running save: a bar, files and bytes done, the time left and rate, the
 * files downloading now and the failures so far, with Stop. The bar carries
 * the progress for assistive technology; the lines are not announced on every
 * update.
 */
export const SaveProgressView = ({
  onStop,
  snapshot,
}: SaveProgressViewProps) => {
  const lines = describeSaveProgress(snapshot);
  const isStopping = snapshot.status !== 'running';

  return (
    <View style={styles.body}>
      <Text
        accessibilityRole="header"
        style={savedPlaylistSectionStyles.groupTitle}
      >
        {SAVE_PROGRESS_TITLE}
      </Text>
      {/* `aria-value*`: react-native-web does not map `accessibilityValue`. */}
      <View
        accessibilityLabel={SAVE_PROGRESS_BAR_LABEL}
        aria-valuemax={PERCENT}
        aria-valuemin={0}
        aria-valuenow={lines.percent}
        aria-valuetext={lines.accessibilityValue}
        role="progressbar"
        style={styles.track}
      >
        <View style={[styles.fill, { width: `${lines.percent}%` }]} />
      </View>
      <Text style={styles.counts}>{lines.counts}</Text>
      {lines.timing ? <Text style={styles.detail}>{lines.timing}</Text> : null}
      {lines.current ? (
        <Text numberOfLines={1} style={styles.detail}>
          {lines.current}
        </Text>
      ) : null}
      {lines.failed ? <Text style={styles.failed}>{lines.failed}</Text> : null}
      <View style={styles.actions}>
        <OutlinedActionButton
          disabled={isStopping}
          label={STOP_SAVE_LABEL}
          onPress={onStop}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: space.sm,
    marginTop: space.sm,
  },
  body: {
    gap: space.sm,
  },
  counts: {
    ...type.rowTitle,
    color: colors.text,
  },
  detail: {
    ...type.rowMeta,
  },
  failed: {
    ...type.rowMeta,
    color: colors.danger,
  },
  fill: {
    height: PROGRESS_LINE_HEIGHT,
    backgroundColor: colors.accent,
  },
  track: {
    height: PROGRESS_LINE_HEIGHT,
    overflow: 'hidden',
    borderRadius: PROGRESS_LINE_HEIGHT / 2,
    backgroundColor: colors.hairline,
  },
});
