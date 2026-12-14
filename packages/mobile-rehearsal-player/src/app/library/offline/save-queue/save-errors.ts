import type { SaveFailureReason } from './save-queue-types';
import { SAVE_STALL_ERROR_NAME } from './save-stall-watch';

/**
 * What to do about a failed file: try it again later (`retry`), stop for a
 * new Drive session (`session`), stop the whole save (`storage-full`), give
 * up on that file (`permanent`), or nothing because it was cancelled (`abort`).
 */
export type SaveErrorClass =
  | { kind: 'abort' }
  | { kind: 'permanent'; reason: SaveFailureReason; message?: string }
  | {
      kind: 'retry';
      reason: SaveFailureReason;
      message?: string;
      /** No answer at all (offline), rather than a busy server. */
      isNetwork?: boolean;
    }
  | { kind: 'session'; message?: string }
  | { kind: 'storage-full' };

const ABORT_ERROR_NAME = 'AbortError';
const QUOTA_ERROR_NAME = 'QuotaExceededError';
const UNAUTHORIZED_STATUS = 401;
const FORBIDDEN_STATUS = 403;
const NOT_FOUND_STATUS = 404;
const REQUEST_TIMEOUT_STATUS = 408;
const TOO_MANY_REQUESTS_STATUS = 429;
const FIRST_SERVER_ERROR_STATUS = 500;
// A status in an older message: "... request failed with 404."
const STATUS_IN_MESSAGE_PATTERN = /failed with (\d{3})\b/;

type ErrorLike = { message?: unknown; name?: unknown; status?: unknown };

const readStatus = (error: ErrorLike): number | null => {
  if (typeof error.status === 'number') {
    return error.status;
  }

  const match =
    typeof error.message === 'string'
      ? STATUS_IN_MESSAGE_PATTERN.exec(error.message)
      : null;

  return match ? Number(match[1]) : null;
};

const readMessage = (error: ErrorLike) => {
  return typeof error.message === 'string' && error.message.trim().length > 0
    ? error.message.trim()
    : undefined;
};

const classifyStatus = (status: number, message?: string): SaveErrorClass => {
  if (status === UNAUTHORIZED_STATUS) {
    return { kind: 'session', message };
  }

  if (status === NOT_FOUND_STATUS) {
    return { kind: 'permanent', message, reason: 'not-found' };
  }

  if (status === FORBIDDEN_STATUS) {
    return { kind: 'permanent', message, reason: 'no-access' };
  }

  if (
    status === REQUEST_TIMEOUT_STATUS ||
    status === TOO_MANY_REQUESTS_STATUS ||
    status >= FIRST_SERVER_ERROR_STATUS
  ) {
    return { kind: 'retry', message, reason: 'connection' };
  }

  return { kind: 'permanent', message, reason: 'other' };
};

/** Sorts a keep's error into what the save does next. */
export const classifySaveError = (error: unknown): SaveErrorClass => {
  if (typeof error !== 'object' || error === null) {
    return { kind: 'permanent', reason: 'other' };
  }

  const errorLike = error as ErrorLike;
  const message = readMessage(errorLike);

  if (errorLike.name === ABORT_ERROR_NAME) {
    return { kind: 'abort' };
  }

  // A file that stopped moving is tried again, like a dropped connection.
  if (errorLike.name === SAVE_STALL_ERROR_NAME) {
    return { kind: 'retry', message, reason: 'connection' };
  }

  if (errorLike.name === QUOTA_ERROR_NAME) {
    return { kind: 'storage-full' };
  }

  const status = readStatus(errorLike);

  if (status !== null) {
    return classifyStatus(status, message);
  }

  // `fetch` rejects with a TypeError when the network is unreachable.
  if (error instanceof TypeError) {
    return { isNetwork: true, kind: 'retry', message, reason: 'connection' };
  }

  return { kind: 'permanent', message, reason: 'other' };
};
