/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createSavedTrackAudioCache } from './saved-track-audio-cache.js';
import {
  isSavedTrackDownloadAbortError,
  startSavedTrackDownload,
  type SavedTrackDownloadResponse,
} from './saved-track-web-download.js';

const TRACK_URL =
  'https://www.googleapis.com/drive/v3/files/drive-file-1?alt=media';

// A fetch fake the test settles explicitly, recording each request's signal.
const createControlledFetch = () => {
  const signals: Array<AbortSignal | undefined> = [];
  let finish: () => void = () => undefined;
  const gate = new Promise<void>((resolve) => {
    finish = resolve;
  });

  return {
    finish: () => finish(),
    signals,
    fetch: async (
      _input: string,
      init?: { signal?: AbortSignal },
    ): Promise<SavedTrackDownloadResponse> => {
      signals.push(init?.signal);
      await gate;

      return { blob: async () => new Blob(['abcd']), ok: true, status: 200 };
    },
  };
};

describe('a saved track download a keep stops', () => {
  it('lets a stopped keep stop waiting without cancelling playback’s download', async () => {
    const cache = createSavedTrackAudioCache(100);
    const controlled = createControlledFetch();
    const stopSave = new AbortController();
    const player = startSavedTrackDownload(
      { url: TRACK_URL },
      { fetch: controlled.fetch },
      { cache, version: 'v1' },
    );
    const keep = startSavedTrackDownload(
      { url: TRACK_URL },
      { fetch: controlled.fetch },
      { cache, cancelOnReset: false, signal: stopSave.signal, version: 'v1' },
    );

    await new Promise((resolve) => setImmediate(resolve));
    stopSave.abort();
    controlled.finish();

    await assert.rejects(keep, isSavedTrackDownloadAbortError);
    assert.equal((await player).size, 4);
    assert.equal(controlled.signals[0]?.aborted, false);
  });

  it('cancels the request when a stopped keep was its only waiter', async () => {
    const cache = createSavedTrackAudioCache(100);
    const controlled = createControlledFetch();
    const stopSave = new AbortController();
    const keep = startSavedTrackDownload(
      { url: TRACK_URL },
      { fetch: controlled.fetch },
      { cache, cancelOnReset: false, signal: stopSave.signal, version: 'v1' },
    );

    await new Promise((resolve) => setImmediate(resolve));
    stopSave.abort();
    controlled.finish();

    await assert.rejects(keep, isSavedTrackDownloadAbortError);
    assert.equal(controlled.signals[0]?.aborted, true);
  });

  it('refuses at once when the keep was already stopped', async () => {
    const cache = createSavedTrackAudioCache(100);
    const controlled = createControlledFetch();
    const stopSave = new AbortController();

    stopSave.abort();

    await assert.rejects(
      startSavedTrackDownload(
        { url: TRACK_URL },
        { fetch: controlled.fetch },
        { cache, signal: stopSave.signal, version: 'v1' },
      ),
      isSavedTrackDownloadAbortError,
    );
  });
});
