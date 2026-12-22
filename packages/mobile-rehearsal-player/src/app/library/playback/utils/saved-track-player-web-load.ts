import {
  isSavedTrackPlayBlockedError,
  reportSavedTrackPlayBlocked,
} from './saved-track-play-blocked';
import { savedTrackAudioCache } from './saved-track-audio-cache';
import { readStoredSavedTrackBlob } from './saved-track-stored-copy';
import {
  abortSavedTrackDownloads,
  parseDriveFileId,
  startSavedTrackDownload,
  type SavedTrackDownloadDependencies,
  type SavedTrackDownloadResponse,
} from './saved-track-web-download';

const SAVED_TRACK_PLAYER_WEB_PATCH = Symbol('saved-track-player-web-patch');
const SAVED_TRACK_PLAYER_WEB_PLAYER_PATCH = Symbol(
  'saved-track-player-web-player-patch',
);

const SAVED_TRACK_PLAYER_WEB_PLAY_WATCH = Symbol(
  'saved-track-player-web-play-watch',
);

// While held, the next reset keeps the audio element's source instead of
// clearing it. A queue advance holds it: an element that keeps playing from one
// item to the next stays allowed to play on iOS, while one that was emptied
// and reloaded can have its next `play()` refused as an unattended start.
let isElementSourceHeld = false;

/** Keeps the element's source through the next reset; call the result to let go. */
export const holdSavedTrackPlayerWebElementSource = () => {
  isElementSourceHeld = true;

  return () => {
    isElementSourceHeld = false;
  };
};

type SavedTrackPlayerWebSwapRequest = {
  /**
   * False leaves the element paused on the new source, for a lead-in that
   * plays first (track-lead-in 7.3). Defaults to true.
   */
  play?: boolean;
  /** The Drive media url of the next track. */
  url: string;
  /** Drive content version; the swap needs the bytes cached at this version. */
  sourceVersion?: string;
};

// Set once the runtime is patched; null where there is no web player.
let swapSourceInPlace:
  | ((request: SavedTrackPlayerWebSwapRequest) => boolean)
  | null = null;

/**
 * Points the playing audio element at the next track's cached bytes and starts
 * it, all synchronously. A locked iOS page keeps running only while audio is
 * playing, so a queue advance that waits on a reset and a download can be
 * suspended before it reaches `play()`; this starts the next track inside the
 * same task that saw the last one end. False when it cannot (no cached bytes,
 * no element), and the normal load path runs instead.
 */
export const trySwapSavedTrackPlayerWebSourceInPlace = (
  request: SavedTrackPlayerWebSwapRequest,
) => {
  return swapSourceInPlace?.(request) ?? false;
};

type SavedTrackPlayerWebTrack = {
  contentType?: string;
  headers?: Record<string, string>;
  /** Drive content version; lets the download be reused. */
  sourceVersion?: string;
  /** Play from the copy on this device only; never fetch from Drive. */
  storedOnly?: boolean;
  url: string;
};

type SavedTrackPlayerWebRuntime = {
  add?: (
    tracks: SavedTrackPlayerWebTrack | SavedTrackPlayerWebTrack[],
    insertBeforeIndex?: number,
  ) => Promise<unknown>;
  load?: (track: SavedTrackPlayerWebTrack) => Promise<unknown>;
  reset?: () => Promise<unknown>;
  setupPlayer?: () => Promise<unknown>;
  stop?: () => Promise<unknown>;
};

type SavedTrackPlayerWebMediaElement = {
  [SAVED_TRACK_PLAYER_WEB_PLAY_WATCH]?: boolean;
  load(): void;
  play?(): Promise<void>;
  removeAttribute?(name: string): void;
  src: string;
};

type SavedTrackPlayerWebPlayer = {
  [SAVED_TRACK_PLAYER_WEB_PLAYER_PATCH]?: boolean;
  getMediaElement?: () => SavedTrackPlayerWebMediaElement | null;
  load(url: string): Promise<unknown>;
};

type SavedTrackPlayerWebDependencies = Partial<
  Omit<SavedTrackDownloadDependencies, 'fetch'>
> & {
  fetch: (
    input: string,
    init?: {
      headers?: Record<string, string>;
      signal?: AbortSignal;
    },
  ) => Promise<SavedTrackDownloadResponse>;
  urlApi: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>;
  windowApi: {
    rntp?: SavedTrackPlayerWebPlayer;
  };
};

type PatchedSavedTrackPlayerWebRuntime = SavedTrackPlayerWebRuntime & {
  [SAVED_TRACK_PLAYER_WEB_PATCH]?: boolean;
};

const getSavedTrackPlayerWebTrackHeaders = (
  track: SavedTrackPlayerWebTrack,
) => {
  const headers = track.headers ?? {};

  return Object.keys(headers).length > 0 ? headers : null;
};

const isSavedTrackPlayerBlobUrl = (url: string) => {
  return url.startsWith('blob:');
};

const fetchSavedTrackBlobUrl = async (
  track: SavedTrackPlayerWebTrack,
  dependencies: SavedTrackPlayerWebDependencies,
) => {
  const trackBlob = await startSavedTrackDownload(
    { headers: track.headers, url: track.url },
    dependencies,
    { version: track.sourceVersion },
  );

  return dependencies.urlApi.createObjectURL(trackBlob);
};

const patchSavedTrackPlayerWebTrack = async (
  track: SavedTrackPlayerWebTrack,
  dependencies: SavedTrackPlayerWebDependencies,
) => {
  if (track.storedOnly) {
    const storedBlob = await readStoredSavedTrackBlob({
      url: track.url,
      version: track.sourceVersion,
    });
    const storedBlobUrl = dependencies.urlApi.createObjectURL(storedBlob);

    return {
      blobUrls: [storedBlobUrl],
      track: { ...track, headers: {}, url: storedBlobUrl },
    };
  }

  const headers = getSavedTrackPlayerWebTrackHeaders(track);

  if (!headers) {
    return {
      blobUrls: [],
      track,
    };
  }

  const blobUrl = await fetchSavedTrackBlobUrl(track, dependencies);

  return {
    blobUrls: [blobUrl],
    track: {
      ...track,
      headers: {},
      url: blobUrl,
    },
  };
};

const patchSavedTrackPlayerWebTracks = async (
  tracks: SavedTrackPlayerWebTrack | SavedTrackPlayerWebTrack[],
  dependencies: SavedTrackPlayerWebDependencies,
) => {
  if (Array.isArray(tracks)) {
    const patchedTracks = await Promise.all(
      tracks.map(async (track) => {
        return patchSavedTrackPlayerWebTrack(track, dependencies);
      }),
    );

    return {
      blobUrls: patchedTracks.flatMap((track) => {
        return track.blobUrls;
      }),
      tracks: patchedTracks.map((track) => {
        return track.track;
      }),
    };
  }

  const patchedTrack = await patchSavedTrackPlayerWebTrack(
    tracks,
    dependencies,
  );

  return {
    blobUrls: patchedTrack.blobUrls,
    tracks: patchedTrack.track,
  };
};

const revokeSavedTrackBlobUrls = (
  blobUrls: string[],
  dependencies: SavedTrackPlayerWebDependencies,
) => {
  for (const blobUrl of blobUrls) {
    dependencies.urlApi.revokeObjectURL(blobUrl);
  }
};

const appendSavedTrackBlobUrls = (
  activeBlobUrls: string[],
  nextBlobUrls: string[],
) => {
  if (nextBlobUrls.length === 0) {
    return activeBlobUrls;
  }

  return [...activeBlobUrls, ...nextBlobUrls];
};

const clearSavedTrackPlayerWebSource = (
  dependencies: SavedTrackPlayerWebDependencies,
) => {
  const mediaElement = dependencies.windowApi.rntp?.getMediaElement?.() ?? null;

  if (!mediaElement) {
    return;
  }

  if (typeof mediaElement.removeAttribute === 'function') {
    mediaElement.removeAttribute('src');
  } else {
    mediaElement.src = '';
  }

  mediaElement.load();
};

/**
 * Reports a `play()` the browser refuses, then rethrows so the track player's
 * own handling is unchanged.
 */
const watchSavedTrackPlayerWebElementPlay = (
  mediaElement: SavedTrackPlayerWebMediaElement | null,
) => {
  if (
    !mediaElement ||
    typeof mediaElement.play !== 'function' ||
    mediaElement[SAVED_TRACK_PLAYER_WEB_PLAY_WATCH]
  ) {
    return;
  }

  const originalPlay = mediaElement.play.bind(mediaElement);

  mediaElement.play = async () => {
    try {
      return await originalPlay();
    } catch (error) {
      if (isSavedTrackPlayBlockedError(error)) {
        reportSavedTrackPlayBlocked();
      }

      throw error;
    }
  };
  mediaElement[SAVED_TRACK_PLAYER_WEB_PLAY_WATCH] = true;
};

const patchSavedTrackPlayerBlobLoad = (
  dependencies: SavedTrackPlayerWebDependencies,
) => {
  const trackPlayerWebPlayer = dependencies.windowApi.rntp;

  if (
    !trackPlayerWebPlayer ||
    trackPlayerWebPlayer[SAVED_TRACK_PLAYER_WEB_PLAYER_PATCH]
  ) {
    return;
  }

  const originalLoad = trackPlayerWebPlayer.load.bind(trackPlayerWebPlayer);

  watchSavedTrackPlayerWebElementPlay(
    trackPlayerWebPlayer.getMediaElement?.() ?? null,
  );

  trackPlayerWebPlayer.load = async (url) => {
    if (!isSavedTrackPlayerBlobUrl(url)) {
      return originalLoad(url);
    }

    const mediaElement = trackPlayerWebPlayer.getMediaElement?.() ?? null;

    if (!mediaElement) {
      return originalLoad(url);
    }

    watchSavedTrackPlayerWebElementPlay(mediaElement);
    mediaElement.src = url;
    mediaElement.load();

    return undefined;
  };

  trackPlayerWebPlayer[SAVED_TRACK_PLAYER_WEB_PLAYER_PATCH] = true;
};

export const patchSavedTrackPlayerWebRuntime = (
  runtime: SavedTrackPlayerWebRuntime,
  dependencies: SavedTrackPlayerWebDependencies,
) => {
  const patchedRuntime = runtime as PatchedSavedTrackPlayerWebRuntime;

  if (patchedRuntime[SAVED_TRACK_PLAYER_WEB_PATCH]) {
    return;
  }

  patchedRuntime[SAVED_TRACK_PLAYER_WEB_PATCH] = true;

  let activeBlobUrls: string[] = [];

  swapSourceInPlace = ({ play = true, sourceVersion, url }) => {
    const mediaElement =
      dependencies.windowApi.rntp?.getMediaElement?.() ?? null;
    const driveFileId = parseDriveFileId(url);
    const cachedBlob =
      driveFileId !== null && sourceVersion !== undefined
        ? savedTrackAudioCache.get(driveFileId, sourceVersion)
        : null;

    if (
      !mediaElement ||
      !cachedBlob ||
      typeof mediaElement.play !== 'function'
    ) {
      return false;
    }

    const previousBlobUrls = activeBlobUrls;
    const blobUrl = dependencies.urlApi.createObjectURL(cachedBlob);

    watchSavedTrackPlayerWebElementPlay(mediaElement);
    activeBlobUrls = [blobUrl];
    mediaElement.src = blobUrl;

    if (play) {
      // A refusal is reported by the play watch; nothing else to do here.
      mediaElement.play().catch(() => undefined);
    }

    revokeSavedTrackBlobUrls(previousBlobUrls, dependencies);

    return true;
  };

  const originalAdd = runtime.add?.bind(runtime);
  const originalLoad = runtime.load?.bind(runtime);
  const originalReset = runtime.reset?.bind(runtime);
  const originalSetupPlayer = runtime.setupPlayer?.bind(runtime);
  const originalStop = runtime.stop?.bind(runtime);

  if (originalSetupPlayer) {
    patchedRuntime.setupPlayer = async () => {
      const result = await originalSetupPlayer();

      patchSavedTrackPlayerBlobLoad(dependencies);

      return result;
    };
  }

  if (originalAdd) {
    patchedRuntime.add = async (tracks, insertBeforeIndex) => {
      patchSavedTrackPlayerBlobLoad(dependencies);

      const patchedTracks = await patchSavedTrackPlayerWebTracks(
        tracks,
        dependencies,
      );

      try {
        const result = await originalAdd(
          patchedTracks.tracks,
          insertBeforeIndex,
        );

        activeBlobUrls = appendSavedTrackBlobUrls(
          activeBlobUrls,
          patchedTracks.blobUrls,
        );

        return result;
      } catch (error) {
        revokeSavedTrackBlobUrls(patchedTracks.blobUrls, dependencies);
        throw error;
      }
    };
  }

  if (originalLoad) {
    patchedRuntime.load = async (track) => {
      patchSavedTrackPlayerBlobLoad(dependencies);

      const patchedTrack = await patchSavedTrackPlayerWebTrack(
        track,
        dependencies,
      );

      try {
        const result = await originalLoad(patchedTrack.track);

        // TrackPlayer web can issue successive load calls before the media
        // element has finished consuming the previous blob URL. Keep blob URLs
        // alive until an explicit reset/stop clears the source.
        activeBlobUrls = appendSavedTrackBlobUrls(
          activeBlobUrls,
          patchedTrack.blobUrls,
        );

        return result;
      } catch (error) {
        revokeSavedTrackBlobUrls(patchedTrack.blobUrls, dependencies);
        throw error;
      }
    };
  }

  if (originalReset) {
    patchedRuntime.reset = async () => {
      abortSavedTrackDownloads();

      try {
        return await originalReset();
      } finally {
        if (!isElementSourceHeld) {
          clearSavedTrackPlayerWebSource(dependencies);
        }

        revokeSavedTrackBlobUrls(activeBlobUrls, dependencies);
        activeBlobUrls = [];
      }
    };
  }

  if (originalStop) {
    patchedRuntime.stop = async () => {
      abortSavedTrackDownloads();

      try {
        return await originalStop();
      } finally {
        clearSavedTrackPlayerWebSource(dependencies);
        revokeSavedTrackBlobUrls(activeBlobUrls, dependencies);
        activeBlobUrls = [];
      }
    };
  }
};
