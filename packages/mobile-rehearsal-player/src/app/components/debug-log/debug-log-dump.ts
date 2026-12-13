import type { DebugLogValue, StoredDebugLog } from './debug-log-core';

/** The file a person takes away (in-app-debug-log design). */
export const DEBUG_LOG_FORMAT = 'choirlms-debug-log';
export const DEBUG_LOG_FORMAT_VERSION = 1;

export type DebugLogDump = {
  format: typeof DEBUG_LOG_FORMAT;
  version: typeof DEBUG_LOG_FORMAT_VERSION;
  createdAt: string;
  /** Events pushed out of the buffer before this dump. */
  dropped: number;
  environment: Record<string, DebugLogValue>;
  header: Record<string, DebugLogValue>;
  sessions: Array<{ id: number; startedAt: string }>;
  entries: StoredDebugLog['entries'];
};

export const buildDebugLogDump = (options: {
  stored: StoredDebugLog;
  environment: Record<string, DebugLogValue>;
  header: Record<string, DebugLogValue>;
  nowMs: number;
}): DebugLogDump => ({
  format: DEBUG_LOG_FORMAT,
  version: DEBUG_LOG_FORMAT_VERSION,
  createdAt: new Date(options.nowMs).toISOString(),
  dropped: options.stored.dropped,
  environment: options.environment,
  header: options.header,
  sessions: options.stored.sessions.map((session) => ({
    id: session.id,
    startedAt: new Date(session.startedAt).toISOString(),
  })),
  entries: options.stored.entries,
});

/** One line per event after the header, so a long log is still readable in a text editor. */
export const serializeDebugLogDump = (dump: DebugLogDump): string => {
  const { entries, ...rest } = dump;
  const head = JSON.stringify(rest, null, 1).replace(/\n}$/, '');

  return `${head},\n "entries": [\n${entries
    .map((entry) => `  ${JSON.stringify(entry)}`)
    .join(',\n')}\n ]\n}\n`;
};
