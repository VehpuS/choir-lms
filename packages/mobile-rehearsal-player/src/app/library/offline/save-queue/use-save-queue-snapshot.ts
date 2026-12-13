import { useSyncExternalStore } from 'react';

import type { SaveQueue } from './save-queue';
import {
  IDLE_SAVE_QUEUE_SNAPSHOT,
  type SaveQueueFile,
  type SaveQueueSnapshot,
} from './save-queue-types';

const NO_QUEUE = {
  getSnapshot: () => IDLE_SAVE_QUEUE_SNAPSHOT,
  subscribe: () => () => undefined,
};

/** Follows a save's progress; idle when there is none. */
export const useSaveQueueSnapshot = <File extends SaveQueueFile>(
  queue: SaveQueue<File> | null,
): SaveQueueSnapshot => {
  const source = queue ?? NO_QUEUE;

  return useSyncExternalStore(
    source.subscribe,
    source.getSnapshot,
    source.getSnapshot,
  );
};
