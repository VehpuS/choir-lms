import type { DriveAuthorizationState } from '@org/google-drive';

import type { DebugLogData } from '../../../components/debug-log/debug-log-core';
import { registerDebugLogHeader } from '../../../components/debug-log/debug-log-header';
import { logDebug } from '../../../components/debug-log/debug-log-instance';
import { hasDriveWriteAccess } from './authorization';

/**
 * What the debug log says about the Google sign-in (in-app-debug-log F1): the
 * session's status, whether it can write, and when it runs out. Never the
 * token, the scope's text or the account: an error is scrubbed of addresses
 * and emails when it is written.
 */

export const DRIVE_AUTH_LOG_AREA = 'drive-auth';

const MS_PER_MINUTE = 60_000;

/** Minutes until the session runs out (negative once it has), or null when unknown. */
const minutesLeft = (expiresAt: string | undefined, nowMs: number) => {
  const expiresMs = expiresAt ? Date.parse(expiresAt) : Number.NaN;

  return Number.isFinite(expiresMs)
    ? Math.round((expiresMs - nowMs) / MS_PER_MINUTE)
    : null;
};

export const describeDriveAuthorization = (
  state: DriveAuthorizationState,
  nowMs: number,
): DebugLogData => ({
  status: state.status,
  hasSession: Boolean(state.accessToken),
  canWrite: hasDriveWriteAccess(state),
  minutesLeft: minutesLeft(state.expiresAt, nowMs),
  error: state.error ?? null,
});

/** What changes the sign-in, as opposed to the clock running down. */
const changeKey = (state: DriveAuthorizationState) =>
  [
    state.status,
    Boolean(state.accessToken),
    hasDriveWriteAccess(state),
    state.expiresAt ?? '',
    state.error ?? '',
  ].join('|');

/**
 * Follows the sign-in: `note` writes a `state` event when the session changes
 * (signed in, expired, a new permission, an error), not on every render, and
 * `describe` answers the header with the latest one.
 */
export const createDriveAuthorizationLog = (dependencies: {
  record: (area: string, event: string, data?: DebugLogData) => void;
  now: () => number;
}) => {
  let latest: DriveAuthorizationState | null = null;
  let latestKey: string | null = null;

  return {
    note(state: DriveAuthorizationState) {
      const key = changeKey(state);

      latest = state;

      if (key === latestKey) {
        return;
      }

      latestKey = key;
      dependencies.record(
        DRIVE_AUTH_LOG_AREA,
        'state',
        describeDriveAuthorization(state, dependencies.now()),
      );
    },
    /** A step of the sign-in: started, dismissed, failed, signed out, expired. */
    step(event: string, data?: DebugLogData) {
      dependencies.record(DRIVE_AUTH_LOG_AREA, event, data);
    },
    describe: (): DebugLogData | null =>
      latest ? describeDriveAuthorization(latest, dependencies.now()) : null,
  };
};

export const driveAuthorizationLog = createDriveAuthorizationLog({
  record: logDebug,
  now: () => Date.now(),
});

registerDebugLogHeader('drive', () => driveAuthorizationLog.describe());
