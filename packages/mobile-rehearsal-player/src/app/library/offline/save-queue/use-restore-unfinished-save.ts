import type { DriveAudioSource } from '@org/audio-library-models';
import { useEffect, useRef } from 'react';

import type { OfflineSaveSession } from './offline-save-session';
import { offlineSaveSession } from './offline-save-session';
import { SAVE_JOB_HEARTBEAT_MS } from './save-job-record';

/**
 * Picks up a save an earlier launch left unfinished, once the library has
 * loaded so each file can be found. While another open tab is running it,
 * this tab looks again every few seconds and takes it over once that tab is
 * gone. It runs once per launch.
 */
export const useRestoreUnfinishedSave = (options: {
  isLibraryLoading: boolean;
  session?: OfflineSaveSession;
  sources: readonly DriveAudioSource[];
}) => {
  const { isLibraryLoading, session = offlineSaveSession, sources } = options;
  const latestSources = useRef(sources);
  const isDone = useRef(false);

  latestSources.current = sources;

  // An empty library may only be a library still arriving: wait for files.
  const isReady = !isLibraryLoading && sources.length > 0;

  useEffect(() => {
    if (!isReady || isDone.current) {
      return;
    }

    let timer: ReturnType<typeof setTimeout> | null = null;
    const attempt = () => {
      const outcome = session.restoreUnfinished((driveFileId) =>
        latestSources.current.find(
          (source) => source.driveFileId === driveFileId,
        ),
      );

      if (outcome === 'busy') {
        timer = setTimeout(attempt, SAVE_JOB_HEARTBEAT_MS);
      } else {
        isDone.current = true;
      }
    };

    attempt();

    return () => {
      if (timer !== null) {
        clearTimeout(timer);
      }
    };
  }, [isReady, session]);
};
