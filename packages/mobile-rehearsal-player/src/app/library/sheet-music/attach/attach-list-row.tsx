import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ariaStateProps } from '../../../components/aria-state';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../../../components/interaction-guard';
import { appTheme } from '../../../utils/theme';

type AttachListRowProps = {
  /** Set for a row with a tick; a row without one acts at once. */
  checked?: boolean;
  disabled: boolean;
  /** Under the name: where it is, or why it can't be chosen. */
  detail?: string;
  leading: ReactNode;
  name: string;
  onPress: () => void;
  trailing?: ReactNode;
};

/** One line of the two lists that link a score and a track. */
export const AttachListRow = ({
  checked,
  detail,
  disabled,
  leading,
  name,
  onPress,
  trailing,
}: AttachListRowProps) => {
  const role = checked === undefined ? 'button' : 'checkbox';

  return (
    <Pressable
      accessibilityLabel={detail ? `${name}, ${detail}` : name}
      accessibilityRole={role}
      accessibilityState={{ checked, disabled }}
      {...ariaStateProps({ checked, disabled }, role)}
      {...interactionGuardProps}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        buttonInteractionGuardStyle,
        pressed ? styles.pressed : undefined,
      ]}
    >
      {leading}
      <View style={styles.texts}>
        <Text
          numberOfLines={1}
          style={[styles.name, disabled ? styles.nameOff : undefined]}
        >
          {name}
        </Text>
        {detail ? (
          <Text numberOfLines={1} style={styles.detail}>
            {detail}
          </Text>
        ) : null}
      </View>
      {trailing}
    </Pressable>
  );
};

const ROW_MIN_HEIGHT = 52;
const PRESSED_OPACITY = 0.7;

const styles = StyleSheet.create({
  detail: {
    ...appTheme.type.rowMeta,
    color: appTheme.colors.textMuted,
  },
  name: {
    ...appTheme.type.rowTitle,
    color: appTheme.colors.text,
  },
  nameOff: {
    color: appTheme.colors.textMuted,
  },
  pressed: {
    opacity: PRESSED_OPACITY,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: appTheme.space.sm,
    minHeight: ROW_MIN_HEIGHT,
    borderBottomWidth: 1,
    borderBottomColor: appTheme.colors.hairline,
  },
  texts: {
    flex: 1,
  },
});
