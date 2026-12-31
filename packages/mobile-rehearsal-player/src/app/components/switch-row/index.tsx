import { Pressable, StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../utils/theme';
import { ariaStateProps } from '../aria-state';

const { colors, radius, space } = appTheme;

const TRACK_WIDTH = 36;
const TRACK_HEIGHT = 20;
const THUMB_SIZE = 16;
const THUMB_INSET = 2;
const DISABLED_OPACITY = 0.5;

type SwitchRowProps = {
  checked: boolean;
  detail: string;
  disabled?: boolean;
  onToggle: (checked: boolean) => void;
  title: string;
};

/** A settings row that is one switch: a title, what it does, and its state. */
export const SwitchRow = ({
  checked,
  detail,
  disabled = false,
  onToggle,
  title,
}: SwitchRowProps) => (
  <Pressable
    {...ariaStateProps({ checked, disabled }, 'switch')}
    accessibilityLabel={title}
    accessibilityRole="switch"
    accessibilityState={{ checked, disabled }}
    disabled={disabled}
    onPress={() => onToggle(!checked)}
    style={[styles.row, disabled ? styles.disabled : null]}
  >
    <View style={styles.text}>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.detail}>{detail}</Text>
    </View>
    <View style={[styles.track, checked ? styles.trackOn : null]}>
      <View style={[styles.thumb, checked ? styles.thumbOn : null]} />
    </View>
  </Pressable>
);

const styles = StyleSheet.create({
  detail: { color: colors.textMuted, fontSize: 13, lineHeight: 18 },
  disabled: { opacity: DISABLED_OPACITY },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.md,
    minHeight: space.touchTarget,
  },
  text: { flex: 1, gap: 2 },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    marginLeft: THUMB_INSET,
    borderRadius: radius.md,
    backgroundColor: colors.textMuted,
  },
  thumbOn: {
    marginLeft: TRACK_WIDTH - THUMB_SIZE - THUMB_INSET,
    backgroundColor: colors.text,
  },
  title: {
    color: colors.text,
    fontSize: 15,
    fontWeight: appTheme.fontWeight.medium,
  },
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    justifyContent: 'center',
    borderRadius: radius.md,
    backgroundColor: colors.divider,
  },
  trackOn: { backgroundColor: colors.accent },
});
