import { useScreenWakeLock } from '../../../components/wake-lock/use-screen-wake-lock';
import {
  keepScreenOnPreference,
  useKeepScreenOnWhileSaving,
} from './keep-screen-on-preference';
import {
  offlineSaveSession,
  useOfflineSaveSession,
  type OfflineSaveSession,
} from './offline-save-session';
import { describeSaveFinish } from './save-progress-labels';
import { SaveProgressDialog } from './save-progress-dialog';
import { SaveFinishNotice, SaveIndicator } from './save-indicator';
import { useSaveQueueSnapshot } from './use-save-queue-snapshot';

/**
 * The app-wide home of the offline save, in the shell: its progress dialog
 * while open, the indicator strip while hidden, and how it ended. While a
 * save runs it holds the screen awake if the person has not turned that off
 * (the browser lets go when the app is hidden and asks again on return).
 */
export const OfflineSaveHost = ({
  session = offlineSaveSession,
}: {
  session?: OfflineSaveSession;
}) => {
  const { finish, isViewOpen, queue, resumed } = useOfflineSaveSession(session);
  const snapshot = useSaveQueueSnapshot(queue);
  const keepScreenOn = useKeepScreenOnWhileSaving();
  const isRunning = snapshot.status === 'running';

  useScreenWakeLock(queue !== null && isRunning && keepScreenOn);

  if (queue) {
    return (
      <>
        {isViewOpen ? null : (
          <SaveIndicator
            onOpen={session.openView}
            resumed={resumed}
            snapshot={snapshot}
          />
        )}
        <SaveProgressDialog
          isVisible={isViewOpen}
          keepScreenOn={{
            onChange: keepScreenOnPreference.set,
            value: keepScreenOn,
          }}
          onHide={session.hideView}
          queue={queue}
        />
      </>
    );
  }

  if (finish) {
    const { message, title } = describeSaveFinish(finish);

    return (
      <SaveFinishNotice
        message={message}
        onDismiss={session.dismissFinish}
        title={title}
      />
    );
  }

  return null;
};
