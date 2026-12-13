import { StyleSheet, Switch, Text, View } from 'react-native';

import { OutlinedActionButton } from '../../../components/outlined-action-button';
import { appTheme } from '../../../utils/theme';
import { savedPlaylistSectionStyles } from '../../components/saved-playlist-section-styles';
import { describeSaveProgress } from './save-progress-labels';
import type { SaveQueueSnapshot } from './save-queue-types';

const { colors, space, type } = appTheme;
const PROGRESS_LINE_HEIGHT = 4;
const PERCENT = 100;

export const SAVE_PROGRESS_TITLE = 'Keeping files offline';
export const STOP_SAVE_LABEL = 'Stop';
export const HIDE_SAVE_LABEL = 'Hide';
export const PAUSE_SAVE_LABEL = 'Pause';
export const RESUME_SAVE_LABEL = 'Resume';
export const SAVE_PROGRESS_BAR_LABEL = 'Offline save progress';
export const KEEP_SCREEN_ON_LABEL = 'Keep screen on while saving';
export const STAY_IN_APP_NOTE =
  'Phones pause the download when the screen locks or you switch apps, so keep this app open until it is done.';

type SaveProgressViewProps = {
  /** Hides the view; the save goes on and the shell shows its progress. */
  onHide?: () => void;
  /** Holds the save; Pause and Resume show only when both are given. */
  onPause?: () => void;
  onResume?: () => void;
  onStop: () => void;
  snapshot: SaveQueueSnapshot;
  /** The keep-screen-on choice; the switch shows only when this is given. */
  keepScreenOn?: {
    onChange: (isOn: boolean) => void;
    value: boolean;
  };
};

/**
 * A running save: a bar, files and bytes done, the time left and rate, the
 * files downloading now and the failures so far, with Stop. The bar carries
 * the progress for assistive technology; the lines are not announced on every
 * update.
 */
export const SaveProgressView = ({
  keepScreenOn,
  onHide,
  onPause,
  onResume,
  onStop,
  snapshot,
}: SaveProgressViewProps) => {
  const lines = describeSaveProgress(snapshot);
  const isStopping =
    snapshot.status !== 'running' && snapshot.status !== 'paused';
  const isHeld = snapshot.pauseReason === 'user';

  return (
    <View style={styles.body}>
      <Text
        accessibilityRole="header"
        style={savedPlaylistSectionStyles.groupTitle}
      >
        {SAVE_PROGRESS_TITLE}
      </Text>
      {/* `aria-value*`: react-native-web does not map `accessibilityValue`. */}
      <View
        accessibilityLabel={SAVE_PROGRESS_BAR_LABEL}
        aria-valuemax={PERCENT}
        aria-valuemin={0}
        aria-valuenow={lines.percent}
        aria-valuetext={lines.accessibilityValue}
        role="progressbar"
        style={styles.track}
      >
        <View style={[styles.fill, { width: `${lines.percent}%` }]} />
      </View>
      <Text style={styles.counts}>{lines.counts}</Text>
      {lines.paused ? (
        <Text accessibilityLiveRegion="polite" style={styles.paused}>
          {lines.paused}
        </Text>
      ) : null}
      {lines.timing ? <Text style={styles.detail}>{lines.timing}</Text> : null}
      {lines.current ? (
        <Text numberOfLines={1} style={styles.detail}>
          {lines.current}
        </Text>
      ) : null}
      {lines.failed ? <Text style={styles.failed}>{lines.failed}</Text> : null}
      {keepScreenOn ? (
        <>
          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{KEEP_SCREEN_ON_LABEL}</Text>
            <Switch
              accessibilityLabel={KEEP_SCREEN_ON_LABEL}
              onValueChange={keepScreenOn.onChange}
              trackColor={{ false: colors.borderChip, true: colors.accent }}
              value={keepScreenOn.value}
            />
          </View>
          <Text style={styles.detail}>{STAY_IN_APP_NOTE}</Text>
        </>
      ) : null}
      <View style={styles.actions}>
        {onHide ? (
          <OutlinedActionButton label={HIDE_SAVE_LABEL} onPress={onHide} />
        ) : null}
        {onPause && onResume ? (
          <OutlinedActionButton
            disabled={isStopping}
            label={isHeld ? RESUME_SAVE_LABEL : PAUSE_SAVE_LABEL}
            onPress={isHeld ? onResume : onPause}
          />
        ) : null}
        <OutlinedActionButton
          disabled={isStopping}
          label={STOP_SAVE_LABEL}
          onPress={onStop}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: space.sm,
    marginTop: space.sm,
  },
  body: {
    gap: space.sm,
  },
  counts: {
    ...type.rowTitle,
    color: colors.text,
  },
  detail: {
    ...type.rowMeta,
  },
  failed: {
    ...type.rowMeta,
    color: colors.danger,
  },
  paused: {
    ...type.rowMeta,
    color: colors.text,
  },
  switchLabel: {
    ...type.rowTitle,
    color: colors.text,
    flex: 1,
  },
  switchRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: space.md,
  },
  fill: {
    height: PROGRESS_LINE_HEIGHT,
    backgroundColor: colors.accent,
  },
  track: {
    height: PROGRESS_LINE_HEIGHT,
    overflow: 'hidden',
    borderRadius: PROGRESS_LINE_HEIGHT / 2,
    backgroundColor: colors.hairline,
  },
});
