import { Pressable, StyleSheet, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { describeSaveIndicator } from './save-progress-labels';
import type { SaveQueueSnapshot } from './save-queue-types';

const { colors, space, type } = appTheme;
const PROGRESS_LINE_HEIGHT = 2;

export const SAVE_INDICATOR_LABEL = 'Show offline save progress';
export const DISMISS_FINISH_LABEL = 'Close';

/**
 * The thin strip the shell shows while a save runs with its view hidden: what
 * it is doing and a bar. Pressing it opens the progress view again.
 */
export const SaveIndicator = ({
  onOpen,
  resumed = false,
  snapshot,
}: {
  onOpen: () => void;
  /** The save was picked up from an earlier launch. */
  resumed?: boolean;
  snapshot: SaveQueueSnapshot;
}) => {
  const { percent, text } = describeSaveIndicator(snapshot, { resumed });

  return (
    <Pressable
      accessibilityHint={text}
      accessibilityLabel={SAVE_INDICATOR_LABEL}
      accessibilityRole="button"
      onPress={onOpen}
      style={styles.strip}
    >
      <Text numberOfLines={1} style={styles.text}>
        {text}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percent}%` }]} />
      </View>
    </Pressable>
  );
};

/** How a save ended, at the foot of the screen until it is closed. */
export const SaveFinishNotice = ({
  message,
  onDismiss,
  title,
}: {
  message: string;
  onDismiss: () => void;
  title: string;
}) => (
  <View accessibilityLiveRegion="polite" style={styles.strip}>
    <View style={styles.finishRow}>
      <View style={styles.finishText}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.text}>{message}</Text>
      </View>
      <OutlinedActionButton label={DISMISS_FINISH_LABEL} onPress={onDismiss} />
    </View>
  </View>
);

const styles = StyleSheet.create({
  fill: {
    height: PROGRESS_LINE_HEIGHT,
    backgroundColor: colors.accent,
  },
  finishRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.md,
  },
  finishText: {
    flex: 1,
    gap: space.xs,
  },
  strip: {
    borderTopColor: colors.hairline,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: space.xs,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  text: {
    ...type.rowMeta,
  },
  title: {
    ...type.rowTitle,
    color: colors.text,
  },
  track: {
    height: PROGRESS_LINE_HEIGHT,
    overflow: 'hidden',
    borderRadius: PROGRESS_LINE_HEIGHT / 2,
    backgroundColor: colors.hairline,
  },
});
