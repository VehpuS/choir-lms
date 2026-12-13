import type { DebugLog, DebugLogEntry, StoredDebugLog } from './debug-log-core';
import { DEBUG_LOG_CAPACITY } from './debug-log-core';

/**
 * Keeps the recording switch and the log across launches (in-app-debug-log
 * design Decision 3): the failures worth logging include the system closing
 * the app in the background, and the log has to survive that.
 */

export const DEBUG_LOG_RECORDING_KEY = 'choirlms.debug-log.recording';
export const DEBUG_LOG_ENTRIES_KEY = 'choirlms.debug-log.entries';
/** About 600 KB: a few thousand events, well inside what a browser stores. */
export const MAX_STORED_BYTES = 600_000;
const SAVE_DELAY_MS = 1000;

export type DebugLogStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

const isEntry = (value: unknown): value is DebugLogEntry => {
  const entry = value as Partial<DebugLogEntry> | null;

  return (
    typeof entry === 'object' &&
    entry !== null &&
    typeof entry.t === 'number' &&
    typeof entry.at === 'number' &&
    typeof entry.session === 'number' &&
    typeof entry.area === 'string' &&
    typeof entry.event === 'string'
  );
};

/** What was stored, or null when it is missing or not a log. */
export const parseStoredDebugLog = (
  raw: string | null,
): StoredDebugLog | null => {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<StoredDebugLog>;
    const entries = Array.isArray(parsed.entries)
      ? parsed.entries.filter(isEntry).slice(-DEBUG_LOG_CAPACITY)
      : [];
    const sessions = Array.isArray(parsed.sessions)
      ? parsed.sessions.filter(
          (session) =>
            typeof session?.id === 'number' &&
            typeof session?.startedAt === 'number',
        )
      : [];

    return entries.length > 0
      ? {
          entries,
          sessions,
          dropped: typeof parsed.dropped === 'number' ? parsed.dropped : 0,
        }
      : null;
  } catch {
    return null;
  }
};

/** The log as text, oldest events dropped until it fits the limit. */
export const serializeStoredDebugLog = (
  stored: StoredDebugLog,
  maxBytes: number = MAX_STORED_BYTES,
): string => {
  let { entries, dropped } = stored;
  let text = JSON.stringify({ ...stored, entries, dropped });

  while (text.length > maxBytes && entries.length > 1) {
    // Halving keeps this a few passes, not one per event.
    const cut = Math.max(1, Math.floor(entries.length / 2));

    entries = entries.slice(cut);
    dropped += cut;
    text = JSON.stringify({ ...stored, entries, dropped });
  }

  return text;
};

export const loadDebugLogState = async (
  storage: DebugLogStorage,
): Promise<{ isRecording: boolean; stored: StoredDebugLog | null }> => {
  try {
    const [recording, entries] = await Promise.all([
      storage.getItem(DEBUG_LOG_RECORDING_KEY),
      storage.getItem(DEBUG_LOG_ENTRIES_KEY),
    ]);

    return {
      isRecording: recording === 'true',
      stored: parseStoredDebugLog(entries),
    };
  } catch {
    return { isRecording: false, stored: null };
  }
};

type Timers = {
  setTimer: (callback: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

/**
 * Writes the log (debounced) and the recording switch whenever they change.
 * A failed write, a full device for one, is ignored: the log is for finding
 * problems and must not make one.
 */
export const startDebugLogPersistence = (options: {
  log: DebugLog;
  storage: DebugLogStorage;
  timers: Timers;
  delayMs?: number;
}) => {
  const { log, storage, timers } = options;
  let timer: unknown = null;
  let lastRecording = log.isRecording();

  const save = () => {
    timer = null;

    const stored = log.read();
    const write =
      stored.entries.length > 0
        ? storage.setItem(
            DEBUG_LOG_ENTRIES_KEY,
            serializeStoredDebugLog(stored),
          )
        : storage.removeItem(DEBUG_LOG_ENTRIES_KEY);

    void write.catch(() => undefined);
  };

  const stop = log.subscribe(() => {
    if (log.isRecording() !== lastRecording) {
      lastRecording = log.isRecording();
      void storage
        .setItem(DEBUG_LOG_RECORDING_KEY, String(lastRecording))
        .catch(() => undefined);
    }

    if (timer === null) {
      timer = timers.setTimer(save, options.delayMs ?? SAVE_DELAY_MS);
    }
  });

  return {
    /** Writes now, for when the page is about to go. */
    flush: () => {
      if (timer !== null) {
        timers.clearTimer(timer);
      }

      save();
    },
    stop: () => {
      stop();

      if (timer !== null) {
        timers.clearTimer(timer);
        timer = null;
      }
    },
  };
};
