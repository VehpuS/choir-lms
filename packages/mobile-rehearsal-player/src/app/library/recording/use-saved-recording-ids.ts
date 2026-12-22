import { useEffect, useState } from 'react';

import {
  getRecordingsSnapshot,
  refreshRecordingsSnapshot,
  subscribeToRecordingsChange,
} from './recordings-store-instance';

/**
 * The ids of the recordings saved on this device, kept current; undefined
 * until the first read, so a recording stem is not shown as deleted before the
 * store has answered.
 */
export const useSavedRecordingIds = (): ReadonlySet<string> | undefined => {
  const [ids, setIds] = useState<ReadonlySet<string> | undefined>(undefined);

  useEffect(() => {
    let isCancelled = false;
    const read = () =>
      new Set(getRecordingsSnapshot().map((recording) => recording.id));

    void refreshRecordingsSnapshot().then(() => {
      if (!isCancelled) {
        setIds(read());
      }
    });

    const unsubscribe = subscribeToRecordingsChange(() => {
      setIds(read());
    });

    return () => {
      isCancelled = true;
      unsubscribe();
    };
  }, []);

  return ids;
};
