import { useEffect, useState, useSyncExternalStore } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../utils/theme';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../interaction-guard';
import { DEBUG_LOG_COPY, MARK_LABELS } from './debug-log-copy';
import { debugLog } from './debug-log-instance';

const SAFE_TOP = 'calc(env(safe-area-inset-top, 0px) + 4px)';
const ACKNOWLEDGE_MS = 1200;

const MARKS: ReadonlyArray<{ label: string; text: string }> = [
  { label: MARK_LABELS.thin, text: DEBUG_LOG_COPY.markThin },
  { label: MARK_LABELS.clear, text: DEBUG_LOG_COPY.markClear },
  { label: MARK_LABELS.other, text: DEBUG_LOG_COPY.markOther },
];

/**
 * While a debug log is recording, three buttons on every screen put what a
 * person hears on the log's timeline without leaving what they are doing
 * (in-app-debug-log design Decision 4).
 */
export const DebugLogMarkBar = () => {
  const isRecording = useSyncExternalStore(
    debugLog.subscribe,
    debugLog.isRecording,
    debugLog.isRecording,
  );
  const [lastMark, setLastMark] = useState<string | null>(null);

  useEffect(() => {
    if (lastMark === null) {
      return undefined;
    }

    const timer = setTimeout(() => setLastMark(null), ACKNOWLEDGE_MS);

    return () => clearTimeout(timer);
  }, [lastMark]);

  if (!isRecording || Platform.OS !== 'web') {
    return null;
  }

  return (
    <View
      accessibilityLabel={DEBUG_LOG_COPY.markBarLabel}
      pointerEvents="box-none"
      style={styles.bar}
    >
      {MARKS.map((mark) => (
        <Pressable
          accessibilityLabel={`Mark: ${mark.label}`}
          accessibilityRole="button"
          {...interactionGuardProps}
          key={mark.label}
          onPress={() => {
            debugLog.mark(mark.label);
            setLastMark(mark.label);
          }}
          style={[
            styles.button,
            lastMark === mark.label ? styles.buttonMarked : null,
            buttonInteractionGuardStyle,
          ]}
        >
          <Text style={styles.text}>
            {lastMark === mark.label ? 'Marked' : mark.text}
          </Text>
        </Pressable>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: appTheme.space.xs,
    justifyContent: 'center',
    left: 0,
    position: 'absolute',
    right: 0,
    top: SAFE_TOP as never,
    zIndex: 1000,
  },
  button: {
    backgroundColor: appTheme.colors.surface,
    borderColor: appTheme.colors.borderSubtle,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: appTheme.space.sm,
  },
  buttonMarked: { borderColor: appTheme.colors.text },
  text: { color: appTheme.colors.text, fontSize: 12 },
});
