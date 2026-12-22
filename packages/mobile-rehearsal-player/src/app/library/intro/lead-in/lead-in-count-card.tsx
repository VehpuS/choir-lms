import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { buttonInteractionGuardStyle } from '../../../components/interaction-guard';
import { appTheme } from '../../../utils/theme';
import { skipActiveLeadIn } from './active-lead-in';
import type { LeadInCountModel } from './lead-in-count-model';
import { useLeadInCount } from './use-lead-in-count';

const { colors, fontWeight, radius, space } = appTheme;
const RING_SIZE = 44;
const DOT_SIZE = 7;

export const LEAD_IN_COUNT_COPY = { skip: 'Skip intro' } as const;

/**
 * The count beside the transport while an intro plays (design §10): the
 * beat in a ring, `Bar n of m`, a dot per beat, the starting note while it
 * sounds, and `Skip intro`.
 */
export const LeadInCountCard = ({
  model,
  onSkip,
  style,
}: {
  model: LeadInCountModel;
  onSkip: () => void;
  style?: StyleProp<ViewStyle>;
}) => (
  <View style={[styles.card, style]}>
    <View
      accessibilityLabel={model.accessibilityLabel}
      accessible
      style={styles.readout}
    >
      <View style={[styles.ring, model.isAccent ? styles.ringAccent : null]}>
        <Text selectable={false} style={styles.ringText}>
          {model.ring}
        </Text>
      </View>
      <View style={styles.copy}>
        {model.barLabel ? (
          <Text selectable={false} style={styles.bar}>
            {model.barLabel}
          </Text>
        ) : (
          <Text selectable={false} style={styles.bar}>
            Intro
          </Text>
        )}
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
      </View>
      {model.note ? (
        <View style={styles.noteChip}>
          <Text selectable={false} style={styles.noteText}>
            {model.note}
          </Text>
        </View>
      ) : null}
    </View>
    <Pressable
      accessibilityLabel={LEAD_IN_COUNT_COPY.skip}
      accessibilityRole="button"
      onPress={onSkip}
      style={({ pressed }) => [
        styles.skip,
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

/** Shows the card while an intro's count plays, and nothing otherwise. */
export const LeadInCountHost = ({
  style,
}: {
  style?: StyleProp<ViewStyle>;
}) => {
  const model = useLeadInCount();

  return model ? (
    <LeadInCountCard model={model} onSkip={skipActiveLeadIn} style={style} />
  ) : null;
};

const styles = StyleSheet.create({
  bar: { color: colors.text, fontSize: 13, fontWeight: fontWeight.medium },
  card: {
    // It appears under a finger still holding Restart, so a long press must
    // not select its text or open iOS Safari's callout; react-native-web
    // honors these, React Native's types do not list them.
    userSelect: 'none',
    WebkitTouchCallout: 'none',
    alignItems: 'center',
    backgroundColor: colors.surfaceRaised,
    borderColor: colors.borderSubtle,
    borderRadius: radius.lg,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  } as ViewStyle,
  copy: { flex: 1, gap: space.xs, minWidth: 0 },
  dot: {
    backgroundColor: colors.borderChip,
    borderRadius: DOT_SIZE / 2,
    height: DOT_SIZE,
    width: DOT_SIZE,
  },
  dotCounted: { backgroundColor: colors.accent },
  dots: { flexDirection: 'row', gap: space.xs },
  noteChip: {
    borderColor: colors.borderChip,
    borderRadius: radius.pill,
    borderWidth: 1,
    paddingHorizontal: space.sm,
    paddingVertical: space.xxs,
  },
  noteText: { color: colors.text, fontSize: 13 },
  pressed: { opacity: 0.7 },
  readout: {
    alignItems: 'center',
    flex: 1,
    flexDirection: 'row',
    gap: space.sm,
    minWidth: 0,
  },
  ring: {
    alignItems: 'center',
    borderColor: colors.borderChip,
    borderRadius: RING_SIZE / 2,
    borderWidth: 2,
    height: RING_SIZE,
    justifyContent: 'center',
    width: RING_SIZE,
  },
  ringAccent: { borderColor: colors.accent },
  ringText: {
    color: colors.text,
    fontSize: 20,
    fontVariant: ['tabular-nums'],
    fontWeight: fontWeight.medium,
  },
  skip: {
    alignItems: 'center',
    borderColor: colors.accent,
    borderRadius: radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: space.touchTarget,
    paddingHorizontal: space.md,
  },
  skipText: { color: colors.accentText, fontSize: 13 },
});
