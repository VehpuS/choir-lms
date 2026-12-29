import type { Ref } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';

import { appTheme } from '../../utils/theme';
import { AppIcon, type AppIconName } from '../app-icon';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../interaction-guard';
import { INTERACTION_STATE_OPACITY } from '../../library/components/interaction-style-tokens';
import {
  OUTLINED_ACTION_BUTTON_ICON_SIZE,
  OUTLINED_ACTION_BUTTON_MIN_HEIGHT,
  OUTLINED_ACTION_BUTTON_TRAILING_ICON_SIZE,
  getOutlinedActionButtonVisualState,
  resolveOutlinedActionButtonPalette,
  type OutlinedActionButtonVariant,
} from './model';
import { ariaStateProps } from '../aria-state';

type OutlinedActionButtonProps = {
  /** Why a disabled action cannot run, read after its name. */
  accessibilityHint?: string;
  accessibilityLabel?: string;
  disabled?: boolean;
  /** Stretch to share a row equally with sibling actions (half-width pairs). */
  fill?: boolean;
  icon?: AppIconName;
  isBusy?: boolean;
  label: string;
  onPress: () => void;
  ref?: Ref<View>;
  /** Marks the action as the current choice in a set (e.g. the running mode). */
  selected?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  /** At the trailing edge, e.g. a chevron on an action that opens a further level. */
  trailingIcon?: AppIconName;
  variant?: OutlinedActionButtonVariant;
};

export const OutlinedActionButton = ({
  accessibilityHint,
  accessibilityLabel,
  disabled = false,
  fill = false,
  icon,
  isBusy = false,
  label,
  onPress,
  ref,
  selected,
  style,
  testID,
  trailingIcon,
  variant = 'neutral',
}: OutlinedActionButtonProps) => {
  const palette = resolveOutlinedActionButtonPalette(variant);
  const isDisabled = disabled || isBusy;

  return (
    <Pressable
      accessibilityHint={accessibilityHint}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityRole="button"
      accessibilityState={{ busy: isBusy, disabled: isDisabled, selected }}
      {...ariaStateProps({ busy: isBusy, disabled: isDisabled, selected })}
      {...interactionGuardProps}
      disabled={isDisabled}
      onPress={onPress}
      ref={ref}
      style={({ pressed }) => {
        const visualState = getOutlinedActionButtonVisualState({
          disabled: isDisabled,
          pressed,
        });

        return [
          styles.button,
          { borderColor: palette.border },
          fill ? styles.fill : undefined,
          buttonInteractionGuardStyle,
          style,
          visualState.pressed ? styles.pressed : undefined,
          visualState.disabled && !isBusy ? styles.disabled : undefined,
        ];
      }}
      testID={testID}
    >
      {isBusy ? (
        <ActivityIndicator color={palette.label} size="small" />
      ) : icon ? (
        <AppIcon
          color={palette.label}
          name={icon}
          size={OUTLINED_ACTION_BUTTON_ICON_SIZE}
        />
      ) : null}
      <Text numberOfLines={1} style={[styles.label, { color: palette.label }]}>
        {label}
      </Text>
      {trailingIcon ? (
        <View pointerEvents="none" style={styles.trailingIcon}>
          <AppIcon
            color={appTheme.colors.icon}
            name={trailingIcon}
            size={OUTLINED_ACTION_BUTTON_TRAILING_ICON_SIZE}
          />
        </View>
      ) : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: OUTLINED_ACTION_BUTTON_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: appTheme.space.xs,
    paddingHorizontal: appTheme.space.lg,
    borderWidth: 1,
    borderRadius: appTheme.radius.md,
    backgroundColor: appTheme.colors.transparent,
  },
  disabled: {
    opacity: INTERACTION_STATE_OPACITY.disabled,
  },
  fill: {
    flex: 1,
  },
  label: {
    ...appTheme.type.button,
    flexShrink: 1,
  },
  pressed: {
    opacity: INTERACTION_STATE_OPACITY.pressed,
  },
  // Out of the row's flow, so the label stays centred like its siblings'.
  trailingIcon: {
    position: 'absolute',
    top: 0,
    right: appTheme.space.lg,
    bottom: 0,
    justifyContent: 'center',
  },
});
