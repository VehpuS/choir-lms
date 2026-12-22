import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { buttonInteractionGuardStyle } from '../../../components/interaction-guard';
import { appTheme } from '../../../utils/theme';
import { skipActiveLeadIn } from './active-lead-in';
import type { LeadInCountModel } from './lead-in-count-model';

const { colors, fontWeight, radius, space } = appTheme;
const DOT_SIZE = 6;
const PILL_HEIGHT = 32;
const SKIP_HIT_SLOP = 8;

export const LEAD_IN_COUNT_COPY = { skip: 'Skip intro' } as const;

/**
 * The count in the playback view's Restart spot while an intro plays
 * (track-lead-in 7.8, the user's choice): the beat, a dot per beat, the
 * starting note while it sounds, and `Skip intro`, in a pill the size of
 * Restart, so nothing around it moves.
 */
export const LeadInCountPill = ({
  model,
  onSkip = skipActiveLeadIn,
}: {
  model: LeadInCountModel;
  onSkip?: () => void;
}) => (
  <View style={styles.pill} testID="lead-in-count">
    <View
      accessibilityLabel={model.accessibilityLabel}
      accessible
      style={styles.readout}
    >
      <Text
        selectable={false}
        style={[styles.beat, model.isAccent ? styles.beatAccent : null]}
      >
        {model.ring}
      </Text>
      {model.dots.length > 0 ? (
        <View style={styles.dots}>
          {model.dots.map((isCounted, at) => (
            <View
              // A fixed row of dots, one per beat of the bar.
              key={`beat-${at + 1}`}
              style={[styles.dot, isCounted ? styles.dotCounted : null]}
            />
          ))}
        </View>
      ) : null}
      {model.note ? (
        <Text selectable={false} style={styles.note}>
          {model.note}
        </Text>
      ) : null}
    </View>
    <Pressable
      accessibilityLabel={LEAD_IN_COUNT_COPY.skip}
      accessibilityRole="button"
      hitSlop={SKIP_HIT_SLOP}
      onPress={onSkip}
      style={({ pressed }) => [
        buttonInteractionGuardStyle,
        pressed ? styles.pressed : null,
      ]}
    >
      <Text selectable={false} style={styles.skipText}>
        {LEAD_IN_COUNT_COPY.skip}
      </Text>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  beat: {
    color: colors.text,
    fontSize: 17,
    fontVariant: ['tabular-nums'],
    fontWeight: fontWeight.medium,
    minWidth: 10,
    textAlign: 'center',
  },
  beatAccent: { color: colors.accentText },
  dot: {
    backgroundColor: colors.borderChip,
    borderRadius: DOT_SIZE / 2,
    height: DOT_SIZE,
    width: DOT_SIZE,
  },
  dotCounted: { backgroundColor: colors.accent },
  dots: { flexDirection: 'row', gap: space.xxs },
  note: { color: colors.textSecondary, fontSize: 12 },
  pill: {
    alignItems: 'center',
    backgroundColor: colors.accentRegionFill,
    borderColor: colors.accent,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space.sm,
    minHeight: PILL_HEIGHT,
    paddingHorizontal: space.md,
    paddingVertical: space.xxs,
    // It appears under a finger still holding Restart, so a long press must
    // not select its text or open iOS Safari's callout; react-native-web
    // honors these, React Native's types do not list them.
    userSelect: 'none',
    WebkitTouchCallout: 'none',
  } as ViewStyle,
  pressed: { opacity: 0.7 },
  readout: { alignItems: 'center', flexDirection: 'row', gap: space.xs },
  skipText: { ...appTheme.type.chip, color: colors.accentText },
});
