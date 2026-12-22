/**
 * The in-app debug log (in-app-debug-log design Decisions 1 and 2): a size-
 * limited, timestamped buffer that any area writes to, written only while
 * recording is on. It holds plain JSON, never audio, names or typed text.
 */

export type DebugLogValue =
  | string
  | number
  | boolean
  | null
  | DebugLogValue[]
  | { [key: string]: DebugLogValue };

export type DebugLogData = Record<string, DebugLogValue>;

export type DebugLogEntry = {
  /** Milliseconds since this session began, to a tenth. Read timelines by this. */
  t: number;
  /** Epoch milliseconds, to line a log up with a screen recording or another log. */
  at: number;
  /** Which run of the app wrote it; a restored log keeps its earlier sessions. */
  session: number;
  area: string;
  event: string;
  data?: DebugLogData;
};

export type DebugLogSession = {
  id: number;
  /** Epoch milliseconds when the session began. */
  startedAt: number;
};

export type DebugLogSnapshot = {
  isRecording: boolean;
  count: number;
  /** Events pushed out of a full buffer, over every session held. */
  dropped: number;
};

export type StoredDebugLog = {
  entries: DebugLogEntry[];
  sessions: DebugLogSession[];
  dropped: number;
};

export const DEBUG_LOG_CAPACITY = 3000;
const MAX_STRING_LENGTH = 200;
const MAX_ARRAY_LENGTH = 50;
const MAX_DEPTH = 4;
const TENTH = 10;
/** More events than this in one second are a runaway writer, not a log: the rest are counted and dropped. */
export const MAX_EVENTS_PER_WINDOW = 300;
export const RATE_WINDOW_MS = 1000;

const URL_PATTERN = /https?:\/\/([^\s/"')]+)[^\s"')]*/g;
/** A Drive file id, a token, a blob name: long runs of letters, digits, `-` and `_`. */
const ID_PATTERN = /[A-Za-z0-9_-]{25,}/g;
/** An email address, such as the Google account in a sign-in error. */
const EMAIL_PATTERN = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[A-Za-z]{2,}/g;

/**
 * Text with addresses cut to their host, email addresses and long identifiers
 * removed, so an error message that quotes a Drive address or the signed-in
 * account cannot carry a file id or an email into a log.
 */
export const scrubLogText = (text: string): string =>
  text
    .replace(URL_PATTERN, 'https://$1/…')
    .replace(EMAIL_PATTERN, '…email…')
    .replace(ID_PATTERN, '…id…');

/** The shortest name worth cutting out: one letter would cut ordinary words. */
const MIN_REDACTED_NAME_LENGTH = 3;

/**
 * Text with the given names (a track's or a folder's) cut out, for an error
 * message the app wrote around an item it names.
 */
export const withoutNames = (text: string, names: readonly string[]): string =>
  names
    .filter((name) => name.trim().length >= MIN_REDACTED_NAME_LENGTH)
    .reduce((result, name) => result.split(name).join('…name…'), text);

/** Plain JSON out of anything: long strings cut, deep or long values trimmed, the rest dropped. */
export const toLogValue = (input: unknown, depth = 0): DebugLogValue => {
  if (input === null || input === undefined) {
    return null;
  }

  if (typeof input === 'string') {
    const text = scrubLogText(input);

    return text.length > MAX_STRING_LENGTH
      ? `${text.slice(0, MAX_STRING_LENGTH)}…`
      : text;
  }

  if (typeof input === 'number') {
    return Number.isFinite(input) ? input : null;
  }

  if (typeof input === 'boolean') {
    return input;
  }

  if (input instanceof Error) {
    return { name: input.name, message: toLogValue(input.message, depth) };
  }

  if (depth >= MAX_DEPTH) {
    return '…';
  }

  if (Array.isArray(input)) {
    return input
      .slice(0, MAX_ARRAY_LENGTH)
      .map((item) => toLogValue(item, depth + 1));
  }

  if (typeof input === 'object') {
    const result: { [key: string]: DebugLogValue } = {};

    for (const [key, value] of Object.entries(input)) {
      if (typeof value !== 'function' && value !== undefined) {
        result[key] = toLogValue(value, depth + 1);
      }
    }

    return result;
  }

  return null;
};

/**
 * A short stable stand-in for an id, so events about one track line up without
 * the log holding the id (a Drive file id is not the person's to share).
 */
export const debugLogId = (id: string): string => {
  let hash = 0x811c9dc5;

  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }

  return hash.toString(16).padStart(8, '0');
};

export type DebugLogDependencies = {
  /** Milliseconds on a monotonic clock (`performance.now()`). */
  now: () => number;
  /** Epoch milliseconds. */
  wallNow: () => number;
  capacity?: number;
};

export const createDebugLog = (dependencies: DebugLogDependencies) => {
  const capacity = dependencies.capacity ?? DEBUG_LOG_CAPACITY;
  let entries: DebugLogEntry[] = [];
  let sessions: DebugLogSession[] = [];
  let dropped = 0;
  let isRecording = false;
  let snapshot: DebugLogSnapshot = { isRecording, count: 0, dropped };
  const sessionStartedPerf = dependencies.now();
  const listeners = new Set<() => void>();

  const newSession = (): DebugLogSession => {
    const previous = sessions.at(-1);
    const session = {
      id: previous ? previous.id + 1 : 1,
      startedAt: dependencies.wallNow(),
    };

    sessions = [...sessions, session];

    return session;
  };
  let current = newSession();

  const publish = () => {
    if (
      snapshot.isRecording !== isRecording ||
      snapshot.count !== entries.length ||
      snapshot.dropped !== dropped
    ) {
      snapshot = { isRecording, count: entries.length, dropped };
    }

    listeners.forEach((listener) => listener());
  };

  let windowStart = dependencies.now();
  let windowCount = 0;
  let windowSkipped = 0;

  const push = (area: string, event: string, data?: unknown) => {
    const nowMs = dependencies.now();

    if (nowMs - windowStart >= RATE_WINDOW_MS) {
      const skipped = windowSkipped;

      windowStart = nowMs;
      windowCount = 0;
      windowSkipped = 0;

      if (skipped > 0) {
        // Once a window, so a flood leaves one line saying how big it was.
        push('log', 'rate-limited', {
          skipped,
          perSecondLimit: MAX_EVENTS_PER_WINDOW,
        });
      }
    }

    if (windowCount >= MAX_EVENTS_PER_WINDOW) {
      windowSkipped += 1;
      dropped += 1;

      return;
    }

    windowCount += 1;

    const entry: DebugLogEntry = {
      t: Math.round((dependencies.now() - sessionStartedPerf) * TENTH) / TENTH,
      at: dependencies.wallNow(),
      session: current.id,
      area,
      event,
    };

    if (data !== undefined) {
      const value = toLogValue(data);

      if (
        value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value)
      ) {
        entry.data = value;
      }
    }

    entries.push(entry);

    if (entries.length > capacity) {
      const over = entries.length - capacity;

      entries = entries.slice(over);
      dropped += over;
    }

    publish();
  };

  return {
    /** Writes an event; nothing at all while recording is off. */
    record: (area: string, event: string, data?: unknown) => {
      if (isRecording) {
        push(area, event, data);
      }
    },
    /** A person's note on the same timeline, as `Sound is thin`. */
    mark: (label: string) => {
      if (isRecording) {
        push('mark', 'mark', { label });
      }
    },
    isRecording: () => isRecording,
    setRecording: (next: boolean) => {
      if (next === isRecording) {
        return;
      }

      // The change itself is the first and last event of a recording.
      if (next) {
        isRecording = true;
        push('log', 'recording-started');
      } else {
        push('log', 'recording-stopped');
        isRecording = false;
        publish();
      }
    },
    clear: () => {
      entries = [];
      dropped = 0;
      publish();
    },
    /** Earlier sessions' events, under their own session ids; this session carries on after them. */
    restore: (stored: StoredDebugLog) => {
      if (stored.entries.length === 0) {
        return;
      }

      // This session's id must follow every restored one, and anything it has
      // already written moves to it.
      const fresh = {
        id: (stored.sessions.at(-1)?.id ?? 0) + 1,
        startedAt: current.startedAt,
      };
      const own = entries.map((entry) => ({ ...entry, session: fresh.id }));
      const all = [...stored.entries, ...own];
      const kept = all.slice(-capacity);

      entries = kept;
      dropped += stored.dropped + (all.length - kept.length);
      sessions = [...stored.sessions, fresh];
      current = fresh;
      publish();
    },
    read: (): StoredDebugLog => ({ entries: [...entries], sessions, dropped }),
    getSnapshot: (): DebugLogSnapshot => snapshot,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
};

export type DebugLog = ReturnType<typeof createDebugLog>;
