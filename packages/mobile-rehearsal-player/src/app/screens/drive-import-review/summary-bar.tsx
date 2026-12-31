import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AppIcon } from '../../components/app-icon';
import { ariaStateProps } from '../../components/aria-state';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../../components/interaction-guard';
import { INTERACTION_STATE_OPACITY } from '../../library/components/interaction-style-tokens';
import { appTheme } from '../../utils/theme';
import type { DriveImportSummaryBarCopy } from './drive-import-review-model';

const { colors, space } = appTheme;

const CHEVRON_SIZE = 18;

type SummaryBarProps = {
  copy: DriveImportSummaryBarCopy;
  isExpanded: boolean;
  onToggle: () => void;
};

/**
 * The import summary in one fixed bar above `New folder`, so it is in reach
 * whatever folder is shown. Pressing it swaps the folder browser for the
 * details and back; nothing else on the screen moves.
 */
export const SummaryBar = ({ copy, isExpanded, onToggle }: SummaryBarProps) => (
  <Pressable
    accessibilityLabel={`Import summary: ${copy.title}, ${copy.detail}`}
    accessibilityRole="button"
    accessibilityState={{ busy: copy.isPlanning, expanded: isExpanded }}
    {...ariaStateProps({ busy: copy.isPlanning, expanded: isExpanded })}
    {...interactionGuardProps}
    onPress={onToggle}
    style={({ pressed }) => [
      styles.bar,
      buttonInteractionGuardStyle,
      pressed && styles.pressed,
    ]}
  >
    {copy.isPlanning ? (
      <ActivityIndicator color={colors.accent} size="small" />
    ) : null}
    <View style={styles.copy}>
      <Text
        accessibilityLiveRegion="polite"
        numberOfLines={2}
        style={[styles.title, copy.tone === 'danger' && styles.danger]}
      >
        {copy.title}
      </Text>
      <Text numberOfLines={2} style={styles.detail}>
        {copy.detail}
      </Text>
    </View>
    <Text style={styles.toggle}>{isExpanded ? 'Hide' : 'Details'}</Text>
    <AppIcon
      color={colors.icon}
      name={isExpanded ? 'chevron-down' : 'chevron-up'}
      size={CHEVRON_SIZE}
    />
  </Pressable>
);

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: space.touchTarget,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: appTheme.radius.md,
    backgroundColor: colors.surface,
  },
  copy: {
    flex: 1,
    gap: space.xxs,
  },
  danger: {
    color: colors.danger,
  },
  detail: {
    ...appTheme.type.body,
    color: colors.textMuted,
  },
  pressed: {
    opacity: INTERACTION_STATE_OPACITY.pressed,
  },
  title: {
    ...appTheme.type.rowTitle,
    color: colors.text,
  },
  toggle: {
    ...appTheme.type.body,
    color: colors.textMuted,
  },
});
