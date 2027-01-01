import { createTrackPlayableItem } from '@org/audio-library-models';

import type {
  DriveAudioSource,
  LibrarySheetMusic,
  SheetMusicFormat,
  SheetMusicSource,
} from '@org/audio-library-models';
import { buildDriveMediaUrl } from '@org/google-drive';
import { persistentAudioCache } from '../playback/audio-cache';
import {
  isLibraryScoreOwnerId,
  toLibraryScoreOwnerId,
} from '../playback/audio-cache/library-score-owner';
import { createSavedTrackDownloadProgressStore } from '../playback/utils/saved-track-download-progress';
import { savedTrackAudioCache } from '../playback/utils/saved-track-audio-cache';
import { createSavedTrackPlaybackRequest } from '../playback/utils/saved-track-playback-view-model';
import { startSavedTrackDownload } from '../playback/utils/saved-track-web-download';
import {
  createOfflineKeeping,
  type KeepOfflineOptions,
  type KeepOfflineResult,
  type KeepScoreRequest,
} from './offline-keeping';
import { offlineStateStore } from './offline-state';
import { partialStore } from './partials/partial-store';
import { createResumableDownload } from './partials/resumable-download';
import { fetchScoreVersion } from './score-version';

export const isOfflineStorageSupported = true;

// Like the waveform prefetch, the download has a progress store of its own and
// opts out of reset cancellation: the mini-player shows nothing for it, and
// starting playback elsewhere does not cancel it.
const keeping = createOfflineKeeping({
  cache: persistentAudioCache,
  download: async (
    { driveFileId, headers, name, url, version },
    options = {},
  ) => {
    const store = createSavedTrackDownloadProgressStore();
    const { onProgress } = options;
    // The keep's own store also receives a download it joined part way.
    const unsubscribe = onProgress
      ? store.subscribe(() => {
          const progress = store.getSnapshot();

          if (progress.status === 'downloading') {
            onProgress(progress.receivedBytes, progress.totalBytes);
          }
        })
      : undefined;

    try {
      return await startSavedTrackDownload(
        { headers, url },
        {
          clearTimer: (handle) => {
            clearTimeout(handle as ReturnType<typeof setTimeout>);
          },
          fetch: globalThis.fetch.bind(globalThis),
          now: () => Date.now(),
          setTimer: (callback, delayMs) => setTimeout(callback, delayMs),
          store,
        },
        {
          cancelOnReset: false,
          name,
          // A kept file over the resumable size stores its parts, so a save
          // stopped part way continues from the last part on the next try.
          resume: version
            ? createResumableDownload(partialStore, driveFileId, version)
            : undefined,
          signal: options.signal,
          version,
        },
      );
    } finally {
      unsubscribe?.();
    }
  },
  downloadScore: async ({ headers, url }, signal) => {
    const response = await fetch(url, {
      headers,
      signal: signal as AbortSignal | undefined,
    });

    if (!response.ok) {
      throw new Error(`Score download failed (${response.status}).`);
    }

    return response.blob();
  },
  memory: savedTrackAudioCache,
  state: offlineStateStore,
});

// Linked pages cannot be stored, and only formats the viewer opens are worth it.
const KEEPABLE_SCORE_FORMATS: readonly SheetMusicFormat[] = [
  'pdf',
  'musicxml',
  'midi',
];

const toKeepScoreRequest = async (
  location: { fileId: string; name: string },
  accessToken: string,
): Promise<KeepScoreRequest> => ({
  driveFileId: location.fileId,
  headers: { Authorization: `Bearer ${accessToken}` },
  name: location.name,
  url: buildDriveMediaUrl(location.fileId),
  version: (await fetchScoreVersion(location.fileId, accessToken)) ?? undefined,
});

/** The Drive file of a score worth keeping, or null for a page or a link. */
export const getKeepableScoreFile = ({
  format,
  location,
}: Pick<SheetMusicSource, 'format' | 'location'>) =>
  location.kind === 'drive' && KEEPABLE_SCORE_FORMATS.includes(format)
    ? location
    : null;

const collectDriveScores = async (
  source: DriveAudioSource,
  accessToken: string,
): Promise<KeepScoreRequest[]> => {
  const scores = (source.sheetMusic ?? []).flatMap(
    (entry) => getKeepableScoreFile(entry) ?? [],
  );

  return Promise.all(
    scores.map((location) => toKeepScoreRequest(location, accessToken)),
  );
};

export const keepSourceOffline = async (
  source: DriveAudioSource,
  accessToken: string,
  options: KeepOfflineOptions = {},
): Promise<KeepOfflineResult> => {
  const { track } = createSavedTrackPlaybackRequest({
    accessToken,
    playableItem: createTrackPlayableItem(source),
  });

  if (track.sourceVersion === undefined) {
    throw new Error('This file has no Drive version yet.');
  }

  return keeping.keepOffline(
    {
      driveFileId: source.driveFileId,
      headers: track.headers,
      name: source.name,
      scores: await collectDriveScores(source, accessToken),
      url: track.url,
      version: track.sourceVersion,
    },
    options,
  );
};

export const removeSourceOffline = (driveFileId: string): Promise<void> => {
  return keeping.removeFromOffline(driveFileId);
};

let sheetMusicKeeps = new AbortController();

/** Stops the scores being kept right now, so a clear is not undone by one. */
export const stopKeepingSheetMusic = (): void => {
  sheetMusicKeeps.abort();
  sheetMusicKeeps = new AbortController();
};

/** Keeps a saved score by itself; false when the device refused the file. */
export const keepSheetMusicOffline = async (
  { id, source }: LibrarySheetMusic,
  accessToken: string,
): Promise<boolean> => {
  const file = getKeepableScoreFile(source);
  // Taken before the first wait, so a clear at any point stops this keep.
  const { signal } = sheetMusicKeeps;

  return file
    ? keeping.keepScore(
        await toKeepScoreRequest(file, accessToken),
        toLibraryScoreOwnerId(id),
        signal,
      )
    : false;
};

export const removeSheetMusicOffline = (sheetMusicId: string): Promise<void> =>
  keeping.releaseScores(toLibraryScoreOwnerId(sheetMusicId));

/**
 * Lets go of scores kept for sheet music the library no longer has, however it
 * left (removed, or the library replaced by a backup).
 */
export const releaseUnsavedSheetMusic = async (
  savedIds: readonly string[],
): Promise<void> => {
  const needed = new Set(savedIds.map(toLibraryScoreOwnerId));
  const owners = new Set(
    (await persistentAudioCache.list()).flatMap(({ ownerIds }) =>
      (ownerIds ?? []).filter(isLibraryScoreOwnerId),
    ),
  );

  for (const owner of owners) {
    if (!needed.has(owner)) {
      await keeping.releaseScores(owner);
    }
  }
};
