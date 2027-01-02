import { StyleSheet, Text, View } from 'react-native';

import { AppIcon } from '../../../../components/app-icon';
import { OutlinedActionButton } from '../../../../components/outlined-action-button';
import { appTheme } from '../../../../utils/theme';
import type { MarksSession } from '../session/use-marks-session';

const ICON_SIZE = 18;

/** What to know about the marks: hidden, not stored, or not readable. */
export const MarksNotices = ({ session }: { session: MarksSession }) => {
  const notice = session.hasUnsaved
    ? {
        action: { label: 'Try again', onPress: session.retrySave },
        icon: 'alert-outline' as const,
        text: 'Your last mark was not saved. This device may be out of space.',
      }
    : session.hasFailedToLoad
      ? {
          icon: 'alert-outline' as const,
          text: 'Your marks could not be read on this device.',
        }
      : session.isHidden && session.hasMarks && !session.isAnnotating
        ? {
            action: { label: 'Show', onPress: () => session.setHidden(false) },
            icon: 'eye-slash' as const,
            text: 'Your marks are hidden',
          }
        : undefined;

  return notice ? (
    <View accessibilityLiveRegion="polite" style={styles.notice}>
      <AppIcon
        color={appTheme.colors.icon}
        name={notice.icon}
        size={ICON_SIZE}
      />
      <Text style={styles.text}>{notice.text}</Text>
      {notice.action ? (
        <OutlinedActionButton
          label={notice.action.label}
          onPress={notice.action.onPress}
          variant="accent"
        />
      ) : null}
    </View>
  ) : null;
};

const styles = StyleSheet.create({
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.sm,
  },
  text: {
    ...appTheme.type.rowMeta,
    flex: 1,
    color: appTheme.colors.textSecondary,
  },
});
