import { useMemo, useRef } from 'react';
import {
  PanResponder,
  StyleSheet,
  Text,
  View,
  type AccessibilityActionEvent,
} from 'react-native';

import { appTheme } from '../../utils/theme';

const { colors, radius, space } = appTheme;
export const WAVEFORM_HANDLE_BADGE_HEIGHT = 22;
const HANDLE_HIT_WIDTH = appTheme.space.touchTarget;
const HANDLE_LINE_WIDTH = 2;
const PERCENT = 100;

type WaveformHandleProps = {
  /** The short text on the handle's flag: `In`, `Out`, `Start`. */
  badge: string;
  /** What assistive technology calls the handle: `In point`. */
  name: string;
  /** The handle's place across the waveform, 0 to 1. */
  ratio: number;
  tone?: 'accent' | 'danger';
  /** Reports the place the handle is dragged to; the owner snaps and stores it. */
  onDrag: (ratio: number, widthPx: number) => void;
  /** An assistive-technology nudge, later (1) or earlier (−1). */
  onNudge: (direction: 1 | -1) => void;
  /** The waveform's width in px, for turning a drag into a place. */
  width: number;
};

/**
 * One draggable handle over a waveform (rehearsal-recording Decision 18,
 * track-lead-in Decision 7): a flag with a line under it, adjustable by
 * assistive technology. Shared by the punch sheet's `In` and `Out` and the
 * intro's start point.
 */
export const WaveformHandle = ({
  badge,
  name,
  onDrag,
  onNudge,
  ratio,
  tone = 'accent',
  width,
}: WaveformHandleProps) => {
  // The responder survives re-renders while it is dragged.
  const latest = useRef({ onDrag, ratio, width });

  latest.current = { onDrag, ratio, width };

  const responder = useMemo(() => {
    let startRatio = 0;

    return PanResponder.create({
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderGrant: () => {
        startRatio = latest.current.ratio;
      },
      onPanResponderMove: (_, gesture) => {
        const { onDrag: drag, width: current } = latest.current;

        if (current > 0) {
          drag(startRatio + gesture.dx / current, current);
        }
      },
      onPanResponderTerminationRequest: () => false,
      onStartShouldSetPanResponder: () => true,
    });
  }, []);
  const isDanger = tone === 'danger';

  return (
    <View
      accessibilityActions={[
        { label: 'Move later', name: 'increment' },
        { label: 'Move earlier', name: 'decrement' },
      ]}
      accessibilityLabel={name}
      accessibilityRole="adjustable"
      accessible
      onAccessibilityAction={(event: AccessibilityActionEvent) =>
        onNudge(event.nativeEvent.actionName === 'increment' ? 1 : -1)
      }
      style={[
        styles.handle,
        { left: `${ratio * PERCENT}%`, marginLeft: -HANDLE_HIT_WIDTH / 2 },
      ]}
      {...responder.panHandlers}
    >
      <View style={[styles.badge, isDanger ? styles.badgeDanger : null]}>
        <Text style={styles.badgeLabel}>{badge}</Text>
      </View>
      <View style={[styles.handleLine, isDanger ? styles.lineDanger : null]} />
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    backgroundColor: colors.accent,
    borderRadius: radius.sm,
    height: WAVEFORM_HANDLE_BADGE_HEIGHT,
    justifyContent: 'center',
    minWidth: WAVEFORM_HANDLE_BADGE_HEIGHT,
    paddingHorizontal: space.xs,
  },
  badgeDanger: { backgroundColor: colors.danger },
  badgeLabel: {
    color: colors.bg,
    fontSize: 12,
    fontWeight: appTheme.fontWeight.medium,
  },
  handle: {
    alignItems: 'center',
    bottom: 0,
    position: 'absolute',
    top: 0,
    width: HANDLE_HIT_WIDTH,
  },
  handleLine: {
    backgroundColor: colors.accent,
    flex: 1,
    width: HANDLE_LINE_WIDTH,
  },
  lineDanger: { backgroundColor: colors.danger },
});
