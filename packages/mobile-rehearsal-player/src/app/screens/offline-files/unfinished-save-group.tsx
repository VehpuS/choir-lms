import { StyleSheet, Text, View } from 'react-native';

import {
  offlineSaveSession,
  useOfflineSaveSession,
  type OfflineSaveSession,
} from '../../library/offline/save-queue/offline-save-session';
import { SaveProgressView } from '../../library/offline/save-queue/save-progress-view';
import { useSaveQueueSnapshot } from '../../library/offline/save-queue/use-save-queue-snapshot';
import { appTheme } from '../../utils/theme';

export const UNFINISHED_SAVE_TITLE = 'Unfinished save';

/**
 * The save still keeping files offline, at the top of the offline files view,
 * whether it started now or was picked up from an earlier launch: its
 * progress, Pause or Resume, and Stop.
 */
export const UnfinishedSaveGroup = ({
  session = offlineSaveSession,
}: {
  session?: OfflineSaveSession;
}) => {
  const { queue } = useOfflineSaveSession(session);
  const snapshot = useSaveQueueSnapshot(queue);

  if (!queue) {
    return null;
  }

  return (
    <View style={styles.group}>
      <Text style={styles.sectionTitle}>{UNFINISHED_SAVE_TITLE}</Text>
      <SaveProgressView
        onPause={() => {
          session.pauseSave();
        }}
        onResume={() => {
          session.resumeSave();
        }}
        onStop={queue.stop}
        snapshot={snapshot}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  group: {
    borderBottomColor: appTheme.colors.borderSubtle,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: appTheme.space.md,
  },
  sectionTitle: {
    ...appTheme.type.kicker,
    color: appTheme.colors.textMuted,
    paddingBottom: appTheme.space.xs,
  },
});
