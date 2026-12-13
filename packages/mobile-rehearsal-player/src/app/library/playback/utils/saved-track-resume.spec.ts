/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createMemoryPartialStore } from '../../offline/partials/memory-partial-store.js';
import {
  CHECKPOINT_BYTES,
  RESUMABLE_MIN_BYTES,
  createResumableDownload,
} from '../../offline/partials/resumable-download.js';
import { createSavedTrackDownloadProgressStore } from './saved-track-download-progress.js';
import {
  downloadSavedTrackBlob,
  type SavedTrackDownloadResponse,
} from './saved-track-web-download.js';

const TRACK_URL =
  'https://www.googleapis.com/drive/v3/files/drive-file-1?alt=media';
const FILE_ID = 'drive-file-1';
const MB = 1024 * 1024;

// Chunks of one repeated byte, so the stored order can be read back.
const respond = (
  status: number,
  chunks: Array<{ byte: number; size: number }>,
): SavedTrackDownloadResponse => {
  const queue = [...chunks];
  const length = chunks.reduce((sum, chunk) => sum + chunk.size, 0);

  return {
    async blob() {
      throw new Error('read through the body');
    },
    body: {
      getReader: () => ({
        read: async () => {
          const next = queue.shift();

          return next
            ? { done: false, value: new Uint8Array(next.size).fill(next.byte) }
            : { done: true };
        },
      }),
    },
    headers: {
      get: (name: string) =>
        name === 'content-length' ? String(length) : null,
    },
    ok: status >= 200 && status < 300,
    status,
  };
};

const setUp = (responses: SavedTrackDownloadResponse[]) => {
  const requests: Array<Record<string, string> | undefined> = [];
  const dependencies = {
    clearTimer: () => undefined,
    fetch: async (
      _url: string,
      init?: { headers?: Record<string, string> },
    ) => {
      requests.push(init?.headers);
      const next = responses.shift();

      assert.ok(next, 'no response left for the request');

      return next;
    },
    now: () => 0,
    setTimer: () => 0,
    store: createSavedTrackDownloadProgressStore(),
  };

  return { dependencies, requests };
};

// React Native's Blob typings accept only strings and blobs; the node test
// Blob takes bytes.
const blobOf = (bytes: Uint8Array) => new Blob([bytes as unknown as Blob]);

const bytesOf = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

describe('downloadSavedTrackBlob with a resumable file', () => {
  it('asks for the rest of a stored part and joins the two', async () => {
    const store = createMemoryPartialStore();

    await store.append(FILE_ID, 'v1', blobOf(new Uint8Array(3).fill(1)), 3);

    const { dependencies, requests } = setUp([
      respond(206, [{ byte: 2, size: 5 }]),
    ]);
    const blob = await downloadSavedTrackBlob(
      {
        resume: createResumableDownload(store, FILE_ID, 'v1'),
        signal: new AbortController().signal,
        url: TRACK_URL,
      },
      dependencies,
    );

    assert.deepEqual(requests, [{ Range: 'bytes=3-' }]);
    assert.deepEqual([...(await bytesOf(blob))], [1, 1, 1, 2, 2, 2, 2, 2]);
    assert.equal(
      store.files.size,
      0,
      'the stored part goes once the file is whole',
    );
  });

  it('drops the stored part when Drive sends the whole file', async () => {
    const store = createMemoryPartialStore();

    await store.append(FILE_ID, 'v1', blobOf(new Uint8Array(3)), 3);

    const { dependencies } = setUp([respond(200, [{ byte: 7, size: 4 }])]);
    const blob = await downloadSavedTrackBlob(
      {
        resume: createResumableDownload(store, FILE_ID, 'v1'),
        signal: new AbortController().signal,
        url: TRACK_URL,
      },
      dependencies,
    );

    assert.deepEqual([...(await bytesOf(blob))], [7, 7, 7, 7]);
    assert.equal(store.files.size, 0);
  });

  it('downloads the whole file again when the range is refused', async () => {
    const store = createMemoryPartialStore();

    await store.append(FILE_ID, 'v1', blobOf(new Uint8Array(9)), 9);

    const { dependencies, requests } = setUp([
      respond(416, []),
      respond(200, [{ byte: 5, size: 4 }]),
    ]);
    const blob = await downloadSavedTrackBlob(
      {
        resume: createResumableDownload(store, FILE_ID, 'v1'),
        signal: new AbortController().signal,
        url: TRACK_URL,
      },
      dependencies,
    );

    assert.deepEqual(requests, [{ Range: 'bytes=9-' }, undefined]);
    assert.equal(blob.size, 4);
  });

  it('starts over when the stored part is from another Drive version', async () => {
    const store = createMemoryPartialStore();

    await store.append(FILE_ID, 'v1', blobOf(new Uint8Array(3)), 3);

    const { dependencies, requests } = setUp([
      respond(200, [{ byte: 4, size: 4 }]),
    ]);

    await downloadSavedTrackBlob(
      {
        resume: createResumableDownload(store, FILE_ID, 'v2'),
        signal: new AbortController().signal,
        url: TRACK_URL,
      },
      dependencies,
    );

    assert.deepEqual(requests, [undefined]);
  });

  it('stores parts of a big file as it goes and keeps them when it stops', async () => {
    const store = createMemoryPartialStore();
    const controller = new AbortController();
    const chunk = CHECKPOINT_BYTES / 2;
    const total = RESUMABLE_MIN_BYTES + CHECKPOINT_BYTES;
    let sent = 0;
    const response: SavedTrackDownloadResponse = {
      async blob() {
        throw new Error('read through the body');
      },
      body: {
        getReader: () => ({
          read: async () => {
            // Stops after two checkpoints' worth, like a dropped connection.
            if (sent >= CHECKPOINT_BYTES * 2 + chunk) {
              controller.abort();
              throw new DOMException('stopped', 'AbortError');
            }

            sent += chunk;

            return { done: false, value: new Uint8Array(chunk) };
          },
        }),
      },
      headers: {
        get: (name: string) =>
          name === 'content-length' ? String(total) : null,
      },
      ok: true,
      status: 200,
    };
    const { dependencies } = setUp([response]);

    await assert.rejects(
      downloadSavedTrackBlob(
        {
          resume: createResumableDownload(store, FILE_ID, 'v1'),
          signal: controller.signal,
          url: TRACK_URL,
        },
        dependencies,
      ),
    );
    await new Promise((resolve) => setImmediate(resolve));

    assert.equal(store.files.get(FILE_ID)?.receivedBytes, CHECKPOINT_BYTES * 2);
    assert.equal(store.files.get(FILE_ID)?.parts.length, 2);
  });

  it('stores nothing for a small file', async () => {
    const store = createMemoryPartialStore();
    const { dependencies } = setUp([respond(200, [{ byte: 1, size: MB }])]);

    await downloadSavedTrackBlob(
      {
        resume: createResumableDownload(store, FILE_ID, 'v1'),
        signal: new AbortController().signal,
        url: TRACK_URL,
      },
      dependencies,
    );

    assert.equal(store.files.size, 0);
  });
});
