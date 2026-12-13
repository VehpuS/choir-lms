import { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ariaStateProps } from '../../components/aria-state';
import {
  buttonInteractionGuardStyle,
  interactionGuardProps,
} from '../../components/interaction-guard';
import { OutlinedActionButton } from '../../components/outlined-action-button';
import {
  DEBUG_LOG_COPY,
  describeLogCount,
} from '../../components/debug-log/debug-log-copy';
import {
  buildDebugLogText,
  debugLog,
  debugLogFileName,
} from '../../components/debug-log/debug-log-instance';
import {
  canShareDebugLog,
  copyDebugLog,
  downloadDebugLog,
} from '../../components/debug-log/debug-log-share';
import { appTheme } from '../../utils/theme';

/** Settings > Debug log: record, download, copy and clear (in-app-debug-log). */
export const DebugLogSection = () => {
  const snapshot = useSyncExternalStore(
    debugLog.subscribe,
    debugLog.getSnapshot,
    debugLog.getSnapshot,
  );
  const [status, setStatus] = useState<string | null>(null);
  // Shown for the person to copy by hand when the browser refuses the clipboard.
  const [manualText, setManualText] = useState<string | null>(null);
  const canShare = canShareDebugLog();

  return (
    <View style={styles.section}>
      <Text style={styles.body}>{DEBUG_LOG_COPY.intro}</Text>
      <Pressable
        accessibilityLabel={DEBUG_LOG_COPY.recordSwitch}
        accessibilityRole="switch"
        accessibilityState={{ checked: snapshot.isRecording }}
        {...ariaStateProps({ checked: snapshot.isRecording })}
        {...interactionGuardProps}
        onPress={() => {
          debugLog.setRecording(!snapshot.isRecording);
          setManualText(null);
          setStatus(null);
        }}
        style={[styles.switchRow, buttonInteractionGuardStyle]}
      >
        <Text style={styles.switchLabel}>{DEBUG_LOG_COPY.recordSwitch}</Text>
        <Text style={styles.switchState}>
          {snapshot.isRecording ? 'On' : 'Off'}
        </Text>
      </Pressable>
      <Text accessibilityLabel="Debug log size" style={styles.body}>
        {describeLogCount(snapshot.count, snapshot.dropped)}
      </Text>
      {canShare ? (
        <View style={styles.actions}>
          <OutlinedActionButton
            disabled={snapshot.count === 0}
            label={DEBUG_LOG_COPY.download}
            onPress={() => {
              void buildDebugLogText().then((text) => {
                setStatus(
                  downloadDebugLog(text, debugLogFileName())
                    ? DEBUG_LOG_COPY.downloaded
                    : DEBUG_LOG_COPY.copyFailed,
                );
              });
            }}
            variant="neutral"
          />
          <OutlinedActionButton
            disabled={snapshot.count === 0}
            label={DEBUG_LOG_COPY.copy}
            onPress={() => {
              void buildDebugLogText().then(async (text) => {
                const copied = await copyDebugLog(text);

                setStatus(
                  copied ? DEBUG_LOG_COPY.copied : DEBUG_LOG_COPY.copyFailed,
                );
                setManualText(copied ? null : text);
              });
            }}
            variant="neutral"
          />
          <OutlinedActionButton
            disabled={snapshot.count === 0}
            label={DEBUG_LOG_COPY.clear}
            onPress={() => {
              debugLog.clear();
              setManualText(null);
              setStatus(null);
            }}
            variant="destructive"
          />
        </View>
      ) : null}
      {status ? (
        <Text accessibilityLiveRegion="polite" style={styles.body}>
          {status}
        </Text>
      ) : null}
      {manualText ? (
        <TextInput
          accessibilityLabel="Debug log text"
          editable={false}
          multiline
          selectTextOnFocus
          style={styles.manual}
          value={manualText}
        />
      ) : null}
      <Text style={styles.body}>{DEBUG_LOG_COPY.privacy}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  actions: { gap: appTheme.space.sm },
  body: {
    color: appTheme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  manual: {
    backgroundColor: appTheme.colors.surface,
    borderRadius: 8,
    color: appTheme.colors.text,
    fontSize: 11,
    maxHeight: 220,
    padding: appTheme.space.sm,
  },
  section: { gap: appTheme.space.sm },
  switchLabel: { color: appTheme.colors.text, flex: 1, fontSize: 15 },
  switchRow: {
    alignItems: 'center',
    borderBottomColor: appTheme.colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    gap: appTheme.space.md,
    minHeight: 48,
  },
  switchState: { color: appTheme.colors.textMuted, fontSize: 14 },
});
