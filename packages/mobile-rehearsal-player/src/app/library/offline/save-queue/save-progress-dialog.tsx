import { CenteredDialogCard } from '../../components/centered-dialog-card';
import type { SaveQueue } from './save-queue';
import type { SaveQueueFile } from './save-queue-types';
import { SaveProgressView } from './save-progress-view';
import { useSaveQueueSnapshot } from './use-save-queue-snapshot';

type SaveProgressDialogProps<File extends SaveQueueFile> = {
  isVisible: boolean;
  keepScreenOn?: { onChange: (isOn: boolean) => void; value: boolean };
  /** Hides the dialog; the save goes on behind it. */
  onHide: () => void;
  queue: SaveQueue<File> | null;
};

/**
 * The progress view of a running save, in a dialog. Hiding it (Hide, Escape
 * or the back gesture) leaves the save running; Stop ends it.
 */
export const SaveProgressDialog = <File extends SaveQueueFile>({
  isVisible,
  keepScreenOn,
  onHide,
  queue,
}: SaveProgressDialogProps<File>) => {
  const snapshot = useSaveQueueSnapshot(queue);

  if (!queue) {
    return null;
  }

  return (
    <CenteredDialogCard isVisible={isVisible} onRequestClose={onHide}>
      <SaveProgressView
        keepScreenOn={keepScreenOn}
        onHide={onHide}
        onPause={() => {
          queue.pauseByUser();
        }}
        onResume={() => {
          queue.resumeByUser();
        }}
        onStop={queue.stop}
        snapshot={snapshot}
      />
    </CenteredDialogCard>
  );
};
