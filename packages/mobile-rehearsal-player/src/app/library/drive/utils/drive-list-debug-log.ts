import type { DebugLogData } from '../../../components/debug-log/debug-log-core';

/**
 * What the debug log says about loading a Drive folder or search
 * (in-app-debug-log F1): when it started, how long it took and how it ended.
 * Never the folder's name, its id or the search text, which the person typed.
 */

export const DRIVE_LOG_AREA = 'drive';

const TENTH = 10;

export type DriveListLogRequest = {
  /** Browsing a folder, or searching. */
  mode: 'browse' | 'search';
  /** My Drive or Shared with me. */
  root: string;
  /** How many folders deep the browse is (the root is 1). */
  depth: number;
};

/**
 * Writes `list-started`, then one of `list-finished`, `list-failed` or
 * `list-cancelled` with the milliseconds it took.
 */
export const startDriveListLog = (
  request: DriveListLogRequest,
  dependencies: {
    record: (area: string, event: string, data?: DebugLogData) => void;
    now: () => number;
  },
) => {
  const startedAt = dependencies.now();
  const ended = (event: string, extra: DebugLogData = {}) => {
    dependencies.record(DRIVE_LOG_AREA, event, {
      mode: request.mode,
      ms: Math.round((dependencies.now() - startedAt) * TENTH) / TENTH,
      ...extra,
    });
  };

  dependencies.record(DRIVE_LOG_AREA, 'list-started', { ...request });

  return {
    finished: () => ended('list-finished'),
    /** `sessionRefused`: Drive refused the session, so it is marked expired. */
    failed: (error: unknown, sessionRefused: boolean) =>
      ended('list-failed', {
        sessionRefused,
        error: error instanceof Error ? error.message : String(error),
      }),
    /** Replaced by a newer request (another folder, a new search) or aborted. */
    cancelled: () => ended('list-cancelled'),
  };
};
