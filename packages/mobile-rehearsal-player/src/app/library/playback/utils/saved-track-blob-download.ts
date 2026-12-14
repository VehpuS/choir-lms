import {
  CHECKPOINT_BYTES,
  RESUMABLE_MIN_BYTES,
  type ResumableDownload,
} from '../../offline/partials/resumable-download';
import {
  IDLE_SAVED_TRACK_DOWNLOAD_PROGRESS,
  type SavedTrackDownloadProgressStore,
} from './saved-track-download-progress';

/** After this long a download counts as slow, for the UI and the dev warning. */
export const SLOW_SAVED_TRACK_DOWNLOAD_MS = 5000;

const CONTENT_LENGTH_HEADER = 'content-length';
const CONTENT_TYPE_HEADER = 'content-type';
const ABORT_ERROR_NAME = 'AbortError';
const DRIVE_FILE_ID_PATTERN = /\/files\/([^/?]+)/;
const MS_PER_SECOND = 1000;
const PARTIAL_CONTENT_STATUS = 206;
const RANGE_NOT_SATISFIABLE_STATUS = 416;

let lastDownloadId = 0;

type SavedTrackDownloadReader = {
  read(): Promise<{ done: boolean; value?: Uint8Array }>;
};

export type SavedTrackDownloadResponse = {
  blob(): Promise<Blob>;
  body?: { getReader(): SavedTrackDownloadReader } | null;
  headers?: { get(name: string): string | null };
  ok: boolean;
  status: number;
};

export type SavedTrackDownloadDependencies = {
  clearTimer: (handle: unknown) => void;
  fetch: (
    input: string,
    init?: {
      headers?: Record<string, string>;
      signal?: AbortSignal;
    },
  ) => Promise<SavedTrackDownloadResponse>;
  now: () => number;
  setTimer: (callback: () => void, delayMs: number) => unknown;
  store: SavedTrackDownloadProgressStore;
  /** Development-only diagnostics; omitted in production builds. */
  warn?: (message: string) => void;
};

/** A download stopped because the player was reset for something newer. */
export const isSavedTrackDownloadAbortError = (error: unknown) => {
  return error instanceof Error && error.name === ABORT_ERROR_NAME;
};

export const createAbortError = () => {
  const error = new Error('Saved track download was superseded.');

  error.name = ABORT_ERROR_NAME;

  return error;
};

/** A media request Drive answered with an error status, kept on the error. */
export const createMediaRequestError = (status: number) => {
  const error = new Error(
    `Web playback media request failed with ${status}.`,
  ) as Error & { status: number };

  error.status = status;

  return error;
};

const parseContentLength = (response: SavedTrackDownloadResponse) => {
  const value = Number(response.headers?.get(CONTENT_LENGTH_HEADER));

  return Number.isFinite(value) && value > 0 ? value : null;
};

export const parseDriveFileId = (url: string) => {
  return DRIVE_FILE_ID_PATTERN.exec(url)?.[1] ?? null;
};

const describeDownload = (url: string) => {
  return parseDriveFileId(url) ?? url;
};

const readResponseBlob = async (
  response: SavedTrackDownloadResponse,
  signal: AbortSignal,
  onChunk: (receivedBytes: number) => void,
  /** Hears every `CHECKPOINT_BYTES` received, with the bytes since the last. */
  onCheckpoint?: (part: Blob, receivedBytes: number) => void,
) => {
  const reader = response.body?.getReader();

  // Without a readable body (older runtimes, test fakes) the download still
  // works; it just reports no intermediate progress.
  if (!reader) {
    return response.blob();
  }

  const chunks: Uint8Array[] = [];
  let receivedBytes = 0;
  let sinceCheckpoint: Uint8Array[] = [];
  let sinceCheckpointBytes = 0;

  for (;;) {
    const { done, value } = await reader.read();

    // Browsers reject the pending read on abort; checking here as well stops
    // a runtime that keeps delivering chunks.
    if (signal.aborted) {
      throw createAbortError();
    }

    if (done) {
      break;
    }

    if (value) {
      chunks.push(value);
      receivedBytes += value.byteLength;
      onChunk(receivedBytes);

      if (onCheckpoint) {
        sinceCheckpoint.push(value);
        sinceCheckpointBytes += value.byteLength;

        if (sinceCheckpointBytes >= CHECKPOINT_BYTES) {
          onCheckpoint(
            new Blob(sinceCheckpoint as unknown as Blob[]),
            receivedBytes,
          );
          sinceCheckpoint = [];
          sinceCheckpointBytes = 0;
        }
      }
    }
  }

  // React Native's Blob typings accept only strings and blobs; this path runs
  // on web only, where byte chunks are valid blob parts.
  return new Blob(chunks as unknown as Blob[], {
    lastModified: Date.now(),
    type: response.headers?.get(CONTENT_TYPE_HEADER) ?? '',
  });
};

/**
 * Downloads a Drive media URL into a blob, publishing progress and a slow
 * flag while it runs, and rejecting with an abort error when `signal` fires.
 */
export const downloadSavedTrackBlob = async (
  request: {
    headers?: Record<string, string>;
    /** Continues from a stored part and stores parts as it goes (keeps). */
    resume?: ResumableDownload;
    signal: AbortSignal;
    url: string;
  },
  dependencies: SavedTrackDownloadDependencies,
): Promise<Blob> => {
  lastDownloadId += 1;
  const downloadId = lastDownloadId;
  const startedAtMs = dependencies.now();
  let receivedBytes = 0;
  let totalBytes: number | null = null;
  let isSlow = false;

  const publish = () => {
    dependencies.store.publish({
      downloadId,
      isSlow,
      receivedBytes,
      startedAtMs,
      status: 'downloading',
      totalBytes,
    });
  };

  const slowTimer = dependencies.setTimer(() => {
    isSlow = true;
    publish();
    dependencies.warn?.(
      `[playback] Slow web media download: Drive file ${describeDownload(request.url)} has taken over ${SLOW_SAVED_TRACK_DOWNLOAD_MS / MS_PER_SECOND} s (${receivedBytes} of ${totalBytes ?? 'unknown'} bytes). Web playback downloads the whole file before it can play; see "Slow connections" in docs/mobile-cross-platform-audio-playback.md.`,
    );
  }, SLOW_SAVED_TRACK_DOWNLOAD_MS);

  publish();

  try {
    if (request.signal.aborted) {
      throw createAbortError();
    }

    const { resume } = request;
    const stored = resume ? await resume.load() : null;
    let offset = stored?.receivedBytes ?? 0;
    const fetchFrom = (fromByte: number) =>
      dependencies.fetch(request.url, {
        headers:
          fromByte > 0
            ? { ...request.headers, Range: `bytes=${fromByte}-` }
            : request.headers,
        signal: request.signal,
      });
    let response = await fetchFrom(offset);

    // Drive ignored the range (200) or refused it (416): the stored part
    // goes, and the file downloads whole.
    if (offset > 0 && response.status !== PARTIAL_CONTENT_STATUS) {
      await resume?.discard();
      offset = 0;

      if (response.status === RANGE_NOT_SATISFIABLE_STATUS) {
        response = await fetchFrom(0);
      }
    }

    if (!response.ok) {
      throw createMediaRequestError(response.status);
    }

    const length = parseContentLength(response);

    totalBytes = length === null ? null : offset + length;
    receivedBytes = offset;
    publish();

    let writes = Promise.resolve();
    const checkpoint =
      resume && totalBytes !== null && totalBytes >= RESUMABLE_MIN_BYTES
        ? (part: Blob, bytesRead: number) => {
            writes = writes.then(() =>
              resume.checkpoint(part, offset + bytesRead),
            );
          }
        : undefined;
    const body = await readResponseBlob(
      response,
      request.signal,
      (bytesRead) => {
        receivedBytes = offset + bytesRead;
        publish();
      },
      checkpoint,
    );

    if (request.signal.aborted) {
      throw createAbortError();
    }

    await writes;

    const blob =
      offset > 0 && stored
        ? new Blob([...stored.parts, body], {
            lastModified: Date.now(),
            type: body.type,
          })
        : body;

    // A stored part that does not add up to the file is not trusted.
    if (offset > 0 && totalBytes !== null && blob.size !== totalBytes) {
      await resume?.discard();

      return downloadSavedTrackBlob(
        { headers: request.headers, signal: request.signal, url: request.url },
        dependencies,
      );
    }

    await resume?.discard();

    return blob;
  } catch (error) {
    throw request.signal.aborted ? createAbortError() : error;
  } finally {
    dependencies.clearTimer(slowTimer);

    // A superseded download finishes after its replacement has started, so it
    // must not clear the replacement's progress.
    const currentProgress = dependencies.store.getSnapshot();

    if (
      currentProgress.status === 'downloading' &&
      currentProgress.downloadId === downloadId
    ) {
      dependencies.store.publish(IDLE_SAVED_TRACK_DOWNLOAD_PROGRESS);
    }
  }
};
