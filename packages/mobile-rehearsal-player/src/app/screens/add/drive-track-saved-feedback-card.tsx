import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '../../components/app-icon';
import { INTERACTION_STATE_OPACITY } from '../../library/components/interaction-style-tokens';
import { appTheme } from '../../utils/theme';
import type { DriveTrackSavedFeedback } from './drive-track-saved-feedback';

const { colors, space } = appTheme;
const CHECK_ICON_SIZE = 20;

type DriveTrackSavedFeedbackCardProps = {
  feedback: DriveTrackSavedFeedback;
  // Wired to the card's interactive controls so an in-flight auto-dismiss
  // timer pauses while the card has focus (e.g. a screen-reader or keyboard
  // user is on it) rather than disappearing out from under them.
  onBlur: () => void;
  onDismiss: () => void;
  onFocus: () => void;
  /** Moves the saved track to another library folder (quick move). */
  onMove: () => void;
  /** Shows the track's folder in Library Files. */
  onOpen: () => void;
};

type CardActionProps = {
  accessibilityLabel: string;
  label: string;
  onBlur: () => void;
  onFocus: () => void;
  onPress: () => void;
};

const CardAction = ({
  accessibilityLabel,
  label,
  onBlur,
  onFocus,
  onPress,
}: CardActionProps) => (
  <Pressable
    accessibilityLabel={accessibilityLabel}
    accessibilityRole="button"
    onBlur={onBlur}
    onFocus={onFocus}
    onPress={onPress}
    style={({ pressed }) => [
      styles.action,
      pressed ? styles.pressed : undefined,
    ]}
  >
    <Text style={styles.actionLabel}>{label}</Text>
  </Pressable>
);

// Screen 1e's save acknowledgment: an opaque card with an accent edge, a
// filled check, `Saved to library` over the file name, and an explicit
// Dismiss (mobile-rehearsal-player-usability requires one). Under the copy,
// `Move…` places the track in another folder and `Open` shows its folder in
// Files (unified-folder-browser 5.1).
export const DriveTrackSavedFeedbackCard = ({
  feedback,
  onBlur,
  onDismiss,
  onFocus,
  onMove,
  onOpen,
}: DriveTrackSavedFeedbackCardProps) => {
  return (
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="summary"
      style={styles.card}
    >
      <View style={styles.summary}>
        <AppIcon
          color={colors.accentText}
          name="check-circle"
          size={CHECK_ICON_SIZE}
        />
        <View style={styles.copy}>
          <Text style={styles.title}>{feedback.title}</Text>
          <Text numberOfLines={1} style={styles.message}>
            {feedback.message}
          </Text>
        </View>
        <CardAction
          accessibilityLabel={`Dismiss ${feedback.title}`}
          label="Dismiss"
          onBlur={onBlur}
          onFocus={onFocus}
          onPress={onDismiss}
        />
      </View>
      <View style={styles.actions}>
        <CardAction
          accessibilityLabel={`Move ${feedback.message} to another folder`}
          label="Move…"
          onBlur={onBlur}
          onFocus={onFocus}
          onPress={onMove}
        />
        <CardAction
          accessibilityLabel={`Open the folder of ${feedback.message}`}
          label="Open"
          onBlur={onBlur}
          onFocus={onFocus}
          onPress={onOpen}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  action: {
    minWidth: space.touchTarget,
    minHeight: space.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.sm,
  },
  actionLabel: {
    ...appTheme.type.button,
    color: colors.accentText,
  },
  // Under the copy, past the check icon, so the actions read as the card's.
  actions: {
    flexDirection: 'row',
    gap: space.xs,
    paddingLeft: CHECK_ICON_SIZE + space.md - space.sm,
  },
  card: {
    paddingVertical: space.xs,
    paddingLeft: space.lg,
    paddingRight: space.xs,
    borderWidth: 1,
    borderColor: colors.accentBorderDeep,
    borderRadius: appTheme.radius.md,
    backgroundColor: colors.surface,
  },
  copy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  message: {
    ...appTheme.type.rowMeta,
    fontSize: 13,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  pressed: {
    opacity: INTERACTION_STATE_OPACITY.pressed,
  },
  title: {
    color: colors.text,
    fontSize: 14,
    fontWeight: appTheme.fontWeight.medium,
  },
});
