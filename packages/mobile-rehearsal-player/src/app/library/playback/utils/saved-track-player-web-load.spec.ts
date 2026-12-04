/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSavedTrackDownloadProgressStore } from './saved-track-download-progress.js';
import { savedTrackAudioCache } from './saved-track-audio-cache.js';
import { subscribeToSavedTrackPlayBlocked } from './saved-track-play-blocked.js';
import {
  holdSavedTrackPlayerWebElementSource,
  patchSavedTrackPlayerWebRuntime,
  trySwapSavedTrackPlayerWebSourceInPlace,
} from './saved-track-player-web-load.js';
import { StoredCopyUnavailableError } from './stored-copy-unavailable-error.js';
import { isSavedTrackDownloadAbortError } from './saved-track-web-download.js';

type SpecTrack = {
  headers?: Record<string, string>;
  sourceVersion?: string;
  storedOnly?: boolean;
  url: string;
};

describe('patchSavedTrackPlayerWebRuntime', () => {
  const createPatchedRuntime = () => {
    const addCalls: Array<{
      insertBeforeIndex?: number;
      tracks: Array<{
        headers?: Record<string, string>;
        url: string;
      }>;
    }> = [];
    const fetchCalls: Array<{
      headers?: Record<string, string>;
      input: string;
    }> = [];
    const loadCalls: Array<{
      headers?: Record<string, string>;
      url: string;
    }> = [];
    const revokedUrls: string[] = [];
    const shakaLoadCalls: string[] = [];
    let blobIndex = 0;
    const mediaElement = {
      loadCallCount: 0,
      playError: null as Error | null,
      async play(): Promise<void> {
        if (mediaElement.playError) {
          throw mediaElement.playError;
        }
      },
      src: '',
      load() {
        mediaElement.loadCallCount += 1;
      },
      removeAttribute(name: string) {
        if (name === 'src') {
          mediaElement.src = '';
        }
      },
    };
    const trackPlayerWebPlayer = {
      getMediaElement() {
        return mediaElement;
      },
      async load(url: string) {
        shakaLoadCalls.push(url);
        return undefined;
      },
    };
    const runtime = {
      async add(tracks: SpecTrack | SpecTrack[], insertBeforeIndex?: number) {
        addCalls.push({
          insertBeforeIndex,
          tracks: Array.isArray(tracks) ? tracks : [tracks],
        });

        return undefined;
      },
      async load(track: { headers?: Record<string, string>; url: string }) {
        loadCalls.push(track);
        return undefined;
      },
      async reset() {
        return undefined;
      },
      async setupPlayer() {
        return undefined;
      },
      async stop() {
        return undefined;
      },
    };

    patchSavedTrackPlayerWebRuntime(runtime, {
      async fetch(input, init) {
        fetchCalls.push({
          headers: init?.headers,
          input,
        });

        return {
          async blob() {
            return new Blob([`audio-${blobIndex + 1}`], {
              lastModified: Date.now(),
              type: 'audio/mpeg',
            });
          },
          ok: true,
          status: 200,
        };
      },
      urlApi: {
        createObjectURL() {
          blobIndex += 1;
          return `blob:track-${blobIndex}`;
        },
        revokeObjectURL(url) {
          revokedUrls.push(url);
        },
      },
      windowApi: {
        rntp: trackPlayerWebPlayer,
      },
    });

    return {
      addCalls,
      fetchCalls,
      loadCalls,
      mediaElement,
      revokedUrls,
      runtime,
      trackPlayerWebPlayer,
      shakaLoadCalls,
    };
  };

  it('fetches blob-backed media for header-authenticated web tracks added through add', async () => {
    const { addCalls, fetchCalls, runtime } = createPatchedRuntime();

    await runtime.setupPlayer();
    await runtime.add(
      [
        {
          headers: {
            Authorization: 'Bearer token',
          },
          url: 'https://example.com/track.mp3',
        },
      ],
      2,
    );

    assert.deepEqual(fetchCalls, [
      {
        headers: {
          Authorization: 'Bearer token',
        },
        input: 'https://example.com/track.mp3',
      },
    ]);
    assert.deepEqual(addCalls, [
      {
        insertBeforeIndex: 2,
        tracks: [
          {
            headers: {},
            url: 'blob:track-1',
          },
        ],
      },
    ]);
  });

  it('keeps the default load path for tracks without auth headers', async () => {
    const { fetchCalls, loadCalls, runtime } = createPatchedRuntime();

    await runtime.setupPlayer();
    await runtime.load({
      url: 'https://example.com/track.mp3',
    });

    assert.deepEqual(fetchCalls, []);
    assert.deepEqual(loadCalls, [
      {
        url: 'https://example.com/track.mp3',
      },
    ]);
  });

  it('routes blob urls through the media element after setup', async () => {
    const { mediaElement, runtime, shakaLoadCalls, trackPlayerWebPlayer } =
      createPatchedRuntime();

    await runtime.setupPlayer();

    await assert.doesNotReject(async () => {
      await trackPlayerWebPlayer.load('blob:track-1');
    });

    assert.deepEqual(shakaLoadCalls, []);
    assert.equal(mediaElement.src, 'blob:track-1');
    assert.equal(mediaElement.loadCallCount, 1);
  });

  it('revokes active blob urls and clears the media source on reset', async () => {
    const { mediaElement, revokedUrls, runtime } = createPatchedRuntime();

    await runtime.setupPlayer();
    await runtime.load({
      headers: {
        Authorization: 'Bearer token',
      },
      url: 'https://example.com/track.mp3',
    });

    mediaElement.src = 'blob:track-1';
    await runtime.reset();

    assert.deepEqual(revokedUrls, ['blob:track-1']);
    assert.equal(mediaElement.src, '');
    assert.equal(mediaElement.loadCallCount, 1);
  });

  it('keeps blob urls alive across repeated load calls until reset', async () => {
    const { loadCalls, revokedUrls, runtime } = createPatchedRuntime();

    await runtime.setupPlayer();
    await runtime.load({
      headers: {
        Authorization: 'Bearer token',
      },
      url: 'https://example.com/track-a.mp3',
    });
    await runtime.load({
      headers: {
        Authorization: 'Bearer token',
      },
      url: 'https://example.com/track-b.mp3',
    });

    assert.deepEqual(loadCalls, [
      {
        headers: {},
        url: 'blob:track-1',
      },
      {
        headers: {},
        url: 'blob:track-2',
      },
    ]);
    assert.deepEqual(revokedUrls, []);

    await runtime.reset();

    assert.deepEqual(revokedUrls, ['blob:track-1', 'blob:track-2']);
  });

  it('aborts a download still in flight when the player is reset, so the stale add never reaches the player', async () => {
    const addCalls: unknown[] = [];
    const revokedUrls: string[] = [];
    const runtime = {
      async add(tracks: unknown) {
        addCalls.push(tracks);
        return undefined;
      },
      async reset() {
        return undefined;
      },
    };

    patchSavedTrackPlayerWebRuntime(runtime, {
      // A download that only settles when its signal aborts, like a slow
      // Drive response that is superseded.
      fetch(_input, init) {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new Error('aborted by the browser'));
          });
        });
      },
      store: createSavedTrackDownloadProgressStore(),
      urlApi: {
        createObjectURL() {
          return 'blob:unused';
        },
        revokeObjectURL(url) {
          revokedUrls.push(url);
        },
      },
      windowApi: {},
    });

    const staleAdd = runtime.add({
      headers: { Authorization: 'Bearer token' },
      url: 'https://example.com/slow-track.mp3',
    });

    await runtime.reset();

    await assert.rejects(staleAdd, (error) => {
      return isSavedTrackDownloadAbortError(error);
    });
    assert.deepEqual(addCalls, []);
    assert.deepEqual(revokedUrls, []);
  });

  it('plays a stored-only track from the stored copy without fetching', async () => {
    const { addCalls, fetchCalls, runtime } = createPatchedRuntime();
    const driveUrl =
      'https://www.googleapis.com/drive/v3/files/stored-file?alt=media';

    savedTrackAudioCache.set('stored-file', 'v1', new Blob(['stored']));

    try {
      await runtime.setupPlayer();
      await runtime.add({
        headers: {},
        sourceVersion: 'v1',
        storedOnly: true,
        url: driveUrl,
      });
    } finally {
      savedTrackAudioCache.clear();
    }

    assert.deepEqual(fetchCalls, []);
    assert.equal(addCalls[0]?.tracks[0]?.url, 'blob:track-1');
  });

  it('fails a stored-only track with no stored copy instead of handing the player the Drive url', async () => {
    const { addCalls, fetchCalls, runtime } = createPatchedRuntime();

    await runtime.setupPlayer();
    await assert.rejects(
      runtime.add({
        headers: {},
        sourceVersion: 'v1',
        storedOnly: true,
        url: 'https://www.googleapis.com/drive/v3/files/missing?alt=media',
      }),
      StoredCopyUnavailableError,
    );
    assert.deepEqual(fetchCalls, []);
    assert.deepEqual(addCalls, []);
  });
  it('keeps the media source through a reset while it is held, then clears it again', async () => {
    const { mediaElement, runtime } = createPatchedRuntime();

    await runtime.setupPlayer();
    mediaElement.src = 'blob:track-1';

    const release = holdSavedTrackPlayerWebElementSource();

    await runtime.reset();
    release();

    assert.equal(mediaElement.src, 'blob:track-1');
    assert.equal(mediaElement.loadCallCount, 0);

    await runtime.reset();

    assert.equal(mediaElement.src, '');
  });

  it('reports a play the browser refuses and still rejects it', async () => {
    const { mediaElement, runtime, trackPlayerWebPlayer } =
      createPatchedRuntime();
    let reports = 0;
    const unsubscribe = subscribeToSavedTrackPlayBlocked(() => {
      reports += 1;
    });

    await runtime.setupPlayer();
    await trackPlayerWebPlayer.load('blob:track-1');

    const refusal = new Error('refused');

    refusal.name = 'NotAllowedError';
    mediaElement.playError = refusal;

    await assert.rejects(mediaElement.play(), refusal);
    assert.equal(reports, 1);

    mediaElement.playError = new Error('decode failed');
    await assert.rejects(mediaElement.play());
    assert.equal(reports, 1);

    unsubscribe();
  });
  describe('swapping the playing element to cached bytes', () => {
    const nextUrl =
      'https://www.googleapis.com/drive/v3/files/next-file?alt=media';

    it('points the element at the cached bytes, plays, and revokes the old blob', async () => {
      const { mediaElement, revokedUrls, runtime } = createPatchedRuntime();
      let playCalls = 0;

      mediaElement.play = async () => {
        playCalls += 1;
      };
      savedTrackAudioCache.set('next-file', 'v2', new Blob(['next']));

      try {
        await runtime.setupPlayer();
        await runtime.load({
          headers: { Authorization: 'Bearer token' },
          url: 'https://example.com/first.mp3',
        });

        const didSwap = trySwapSavedTrackPlayerWebSourceInPlace({
          sourceVersion: 'v2',
          url: nextUrl,
        });

        assert.equal(didSwap, true);
        assert.equal(mediaElement.src, 'blob:track-2');
        assert.equal(playCalls, 1);
        assert.deepEqual(revokedUrls, ['blob:track-1']);
      } finally {
        savedTrackAudioCache.clear();
      }
    });

    it('does nothing when the next bytes are not cached', async () => {
      const { mediaElement, runtime } = createPatchedRuntime();

      await runtime.setupPlayer();
      mediaElement.src = 'blob:track-1';

      assert.equal(
        trySwapSavedTrackPlayerWebSourceInPlace({
          sourceVersion: 'v2',
          url: nextUrl,
        }),
        false,
      );
      assert.equal(mediaElement.src, 'blob:track-1');
    });
  });
});
