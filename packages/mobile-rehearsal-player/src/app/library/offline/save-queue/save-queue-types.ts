import type { KeepOfflineResult } from '../offline-keeping';

/** One file a save keeps offline. */
export type SaveQueueFile = {
  driveFileId: string;
  name: string;
  /** From the library; unknown until the download says or finishes. */
  sizeBytes?: number;
  /**
   * Already stored (cached automatically), so keeping it only pins it: it
   * counts as a file but adds nothing to the bytes to download.
   */
  alreadyStored?: boolean;
};

/** Why a file was not kept. */
export type SaveFailureReason =
  | 'connection'
  | 'not-found'
  | 'no-access'
  | 'session'
  | 'storage-full'
  | 'other';

export type SaveFailure = {
  driveFileId: string;
  message?: string;
  name: string;
  reason: SaveFailureReason;
};

export type KeepOneOptions = {
  /** Received bytes of this file, and its size once the response says. */
  onProgress: (receivedBytes: number, totalBytes: number | null) => void;
  signal: AbortSignal;
};

export type KeepOne<File extends SaveQueueFile> = (
  file: File,
  options: KeepOneOptions,
) => Promise<KeepOfflineResult>;

export type SaveQueueStatus =
  | 'idle'
  | 'running'
  /** Waiting for the connection or a new Drive session, then continuing. */
  | 'paused'
  | 'finished'
  | 'stopped';

/** What a paused save waits for: the connection, a session, or a person. */
export type SavePauseReason = 'offline' | 'session' | 'user';

/**
 * What an earlier run of the same save already did, carried into the next
 * run when a save resumes after the app was closed.
 */
export type SaveCarry = {
  failures: SaveFailure[];
  kept: number;
  keptBytes: number;
  scoresSkippedFileIds: string[];
};

export type SaveStartOptions = {
  carried?: SaveCarry;
  /** Starts held, as the person left it before the app closed. */
  startPaused?: boolean;
};

export type SaveStopReason = 'session' | 'storage-full' | 'user';

/** What the progress view and the finish message read. */
export type SaveQueueSnapshot = {
  bytes: {
    done: number;
    total: number;
    /** Files whose size is still unknown, so the total is a lower bound. */
    unknownSizeFiles: number;
  };
  /** Names of the files downloading now, in the order they started. */
  current: string[];
  failures: SaveFailure[];
  files: {
    downloading: number;
    failed: number;
    kept: number;
    /** Kept files whose sheet music could not all be kept. */
    scoresSkipped: number;
    total: number;
  };
  /** Drive ids of kept files whose sheet music could not all be kept. */
  scoresSkippedFileIds: string[];
  /** Measured download rate; undefined until there is enough to measure. */
  bytesPerSecond?: number;
  /** Estimated seconds left; undefined while it cannot be estimated. */
  secondsLeft?: number;
  pauseReason?: SavePauseReason;
  startedAt: number;
  status: SaveQueueStatus;
  stopReason?: SaveStopReason;
};

export const IDLE_SAVE_QUEUE_SNAPSHOT: SaveQueueSnapshot = {
  bytes: { done: 0, total: 0, unknownSizeFiles: 0 },
  current: [],
  failures: [],
  files: { downloading: 0, failed: 0, kept: 0, scoresSkipped: 0, total: 0 },
  scoresSkippedFileIds: [],
  startedAt: 0,
  status: 'idle',
};
