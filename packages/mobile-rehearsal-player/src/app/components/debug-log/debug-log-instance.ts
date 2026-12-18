import AsyncStorage from '@react-native-async-storage/async-storage';

import { createDebugLog } from './debug-log-core';
import { createBrowserDebugLogScope } from './debug-log-browser';
import {
  buildDebugLogDump,
  fitDebugLogDump,
  serializeDebugLogDump,
} from './debug-log-dump';
import { describeDebugLogEnvironment } from './debug-log-environment';
import {
  collectDebugLogHeader,
  readDebugLogClocks,
  readDebugLogSamples,
} from './debug-log-header';
import {
  loadDebugLogState,
  startDebugLogPersistence,
} from './debug-log-storage';
import { bindWatchersToRecording } from './debug-log-lifecycle';
import { installDebugLogWatchers } from './debug-log-watchers';

/**
 * The app's one debug log (in-app-debug-log). Areas write with `logDebug`,
 * which is a no-op until a person turns recording on in Settings > Debug log.
 */
export const debugLog = createDebugLog({
  now: () => globalThis.performance?.now?.() ?? Date.now(),
  wallNow: () => Date.now(),
});

export const logDebug = debugLog.record;

// The watchers run only while recording, whoever turned it on.
bindWatchersToRecording(debugLog, () => {
  const scope = createBrowserDebugLogScope();

  return scope
    ? installDebugLogWatchers({
        log: debugLog,
        scope,
        readSamples: readDebugLogSamples,
        readClock: readDebugLogClocks,
      })
    : null;
});

let started: Promise<void> | null = null;

/**
 * Restores the recording switch and the stored log, and keeps both stored from
 * here on. Called once as the app starts; later calls return the same promise.
 */
export const startDebugLog = (): Promise<void> => {
  started ??= (async () => {
    const { isRecording, stored } = await loadDebugLogState(AsyncStorage);

    if (stored) {
      debugLog.restore(stored);
    }

    startDebugLogPersistence({
      log: debugLog,
      storage: AsyncStorage,
      timers: {
        setTimer: (callback, ms) => setTimeout(callback, ms),
        clearTimer: (handle) =>
          clearTimeout(handle as ReturnType<typeof setTimeout>),
      },
    });
    debugLog.setRecording(isRecording);
  })();

  return started;
};

/**
 * The log as the file text, with the device and audio header read now. With
 * `maxChars` (a phone's share sheet), the oldest events are left out to fit,
 * and `trimmed` says how many.
 */
export const buildDebugLogText = async (
  maxChars?: number,
): Promise<{ text: string; trimmed: number }> => {
  const dump = buildDebugLogDump({
    stored: debugLog.read(),
    environment: describeDebugLogEnvironment(),
    header: await collectDebugLogHeader(),
    nowMs: Date.now(),
  });
  const fitted =
    maxChars === undefined ? dump : fitDebugLogDump(dump, maxChars);

  return { text: serializeDebugLogDump(fitted), trimmed: fitted.trimmed ?? 0 };
};

export const debugLogFileName = (nowMs: number = Date.now()): string =>
  `choirlms-debug-log-${new Date(nowMs).toISOString().replace(/[:.]/g, '-')}.json`;
