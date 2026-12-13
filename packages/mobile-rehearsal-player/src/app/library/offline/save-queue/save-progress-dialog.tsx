import { CenteredDialogCard } from '../../components/centered-dialog-card';
import type { SaveQueue } from './save-queue';
import type { SaveQueueFile } from './save-queue-types';
import { SaveProgressView } from './save-progress-view';
import { useSaveQueueSnapshot } from './use-save-queue-snapshot';

/**
 * The progress view of a running save, in a dialog. It stays until the save
 * ends: Stop is the way out, so Escape and the back gesture do nothing.
 */
export const SaveProgressDialog = <File extends SaveQueueFile>({
  queue,
}: {
  queue: SaveQueue<File> | null;
}) => {
  const snapshot = useSaveQueueSnapshot(queue);

  if (!queue) {
    return null;
  }

  return (
    <CenteredDialogCard isVisible onRequestClose={() => undefined}>
      <SaveProgressView onStop={queue.stop} snapshot={snapshot} />
    </CenteredDialogCard>
  );
};
