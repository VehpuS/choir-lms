import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, Text } from 'react-native';
import type { AccessibilityActionEvent } from 'react-native';

import { AppIcon } from '../../../../components/app-icon';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../../../../components/interaction-guard';
import { appTheme } from '../../../../utils/theme';
import {
  createHoldToRestart,
  HOLD_HINT_MS,
  HOLD_TO_RESTART_MS,
  RESTART_ACCESSIBILITY_HINT,
  RESTART_ACCESSIBILITY_LABEL,
  RESTART_HINT_LABEL,
  RESTART_LABEL,
} from './model';
import { holdToRestartStyles as styles } from './styles';

const ICON_SIZE = 14;
const EMPTY_MS = 150;
const ACTIONS = [{ label: RESTART_ACCESSIBILITY_LABEL, name: 'activate' }];

const useFill = () => {
  const fill = useRef(new Animated.Value(0)).current;
  const to = (value: number, ms: number) => {
    fill.stopAnimation();
    Animated.timing(fill, {
      duration: ms,
      easing: Easing.linear,
      toValue: value,
      useNativeDriver: false,
    }).start();
  };

  return {
    empty: () => to(0, EMPTY_MS),
    fill,
    start: () => to(1, HOLD_TO_RESTART_MS),
  };
};

/**
 * The Restart pill between the timeline times: hold it for half a second,
 * while its background fills, to start the item again with its intro.
 */
export const HoldToRestartButton = (props: { onRestart: () => void }) => {
  const onRestart = useRef(props.onRestart);
  onRestart.current = props.onRestart;
  const fill = useFill();
  const [hinting, setHinting] = useState(false);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hold = useRef(
    createHoldToRestart({
      onRestart: () => onRestart.current(),
      onShortTap: () => {
        setHinting(true);
        if (hintTimer.current !== null) {
          clearTimeout(hintTimer.current);
        }
        hintTimer.current = setTimeout(() => setHinting(false), HOLD_HINT_MS);
      },
    }),
  ).current;

  useEffect(
    () => () => {
      hold.dispose();
      if (hintTimer.current !== null) {
        clearTimeout(hintTimer.current);
      }
    },
    [hold],
  );

  return (
    <Pressable
      accessibilityActions={ACTIONS}
      accessibilityHint={RESTART_ACCESSIBILITY_HINT}
      accessibilityLabel={RESTART_ACCESSIBILITY_LABEL}
      accessibilityRole="button"
      {...interactionGuardProps}
      onAccessibilityAction={(event: AccessibilityActionEvent) => {
        if (event.nativeEvent.actionName === 'activate') {
          onRestart.current();
        }
      }}
      onPress={hold.click}
      onPressIn={() => {
        setHinting(false);
        fill.start();
        hold.press();
      }}
      onPressOut={() => {
        fill.empty();
        hold.release();
      }}
      style={[styles.pill, buttonInteractionGuardStyle]}
      testID="hold-to-restart"
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fill,
          {
            width: fill.fill.interpolate({
              inputRange: [0, 1],
              outputRange: ['0%', '100%'],
            }),
          },
        ]}
      />
      <AppIcon
        color={appTheme.colors.accentText}
        name="replay"
        size={ICON_SIZE}
      />
      <Text selectable={false} style={styles.label}>
        {hinting ? RESTART_HINT_LABEL : RESTART_LABEL}
      </Text>
    </Pressable>
  );
};
