import type { DebugLog } from './debug-log-core';

/**
 * Keeps the watchers installed exactly while recording is on. Installing
 * writes events (the page state, the first sample), and each write tells this
 * module's own subscriber again, so the state is set before installing, not
 * after: otherwise each event would start another install.
 */
export const bindWatchersToRecording = (
  log: DebugLog,
  install: () => (() => void) | null,
): (() => void) => {
  let isWatching = false;
  let uninstall: (() => void) | null = null;

  return log.subscribe(() => {
    if (log.isRecording() && !isWatching) {
      isWatching = true;
      uninstall = install();
    } else if (!log.isRecording() && isWatching) {
      isWatching = false;
      uninstall?.();
      uninstall = null;
    }
  });
};
