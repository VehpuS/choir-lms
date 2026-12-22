import { StyleSheet, type ViewStyle } from 'react-native';

import { appTheme } from '../../../../utils/theme';

const { colors, radius, space, type } = appTheme;

export const holdToRestartStyles = StyleSheet.create({
  fill: {
    backgroundColor: colors.accentGlow,
    bottom: 0,
    left: 0,
    position: 'absolute',
    top: 0,
  },
  label: {
    ...type.chip,
    color: colors.accentText,
  },
  pill: {
    alignItems: 'center',
    borderColor: colors.accentBorderSoft,
    borderRadius: radius.pill,
    borderWidth: 1,
    flexDirection: 'row',
    gap: space.xs,
    minHeight: 32,
    overflow: 'hidden',
    paddingHorizontal: space.md,
    paddingVertical: space.xxs,
    // A long press must not select the label or open iOS Safari's callout;
    // react-native-web honors these, React Native's types do not list them.
    userSelect: 'none',
    WebkitTouchCallout: 'none',
  } as ViewStyle,
});
