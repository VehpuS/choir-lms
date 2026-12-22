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
  /** The oldest events left out so the text fits a phone's share sheet. */
  trimmed?: number;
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

/** Each event's line length in the serialized text. */
const entryLineLengths = (entries: DebugLogDump['entries']): number[] =>
  entries.map((entry) => `  ${JSON.stringify(entry)}`.length);

/**
 * The newest events that fit in `maxChars` of text, with how many older ones
 * were left out. A share sheet hands the text to another app in one message,
 * and Android refuses (and can crash on) one that is too large, so the native
 * share and copy cut the oldest events rather than fail.
 */
export const fitDebugLogDump = (
  dump: DebugLogDump,
  maxChars: number,
): DebugLogDump => {
  const lengths = entryLineLengths(dump.entries);
  // The header with room for the `trimmed` count, which may be added below.
  const frame = serializeDebugLogDump({
    ...dump,
    trimmed: dump.entries.length,
    entries: [],
  }).length;
  // Each line after the first is preceded by `,\n`.
  let total = frame + lengths.reduce((sum, length) => sum + length + 2, 0);
  let skip = 0;

  while (skip < lengths.length && total > maxChars) {
    total -= (lengths[skip] ?? 0) + 2;
    skip += 1;
  }

  return skip === 0
    ? dump
    : { ...dump, trimmed: skip, entries: dump.entries.slice(skip) };
};
