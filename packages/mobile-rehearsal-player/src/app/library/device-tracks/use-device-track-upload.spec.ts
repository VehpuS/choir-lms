/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type {
  DriveResumableUploadResult,
  UploadDriveFileResumableOptions,
} from '@org/google-drive';
import { createElement } from 'react';
import { act, create } from 'react-test-renderer';

import type { DeviceTrackFile } from './device-track-file-model.js';
import {
  useDeviceTrackUpload,
  type DeviceTrackDependencies,
  type DeviceTrackUploaded,
} from './use-device-track-upload.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const FILE: DeviceTrackFile = {
  mimeType: 'audio/mpeg',
  name: 'Alto.mp3',
  readRange: async (start, end) => new Uint8Array(end - start),
  size: 1000,
};
const TARGET = { folderId: 'folder-1', folderName: 'Rehearsals' };
const UPLOADED: DriveResumableUploadResult = {
  file: { id: 'drive-1', name: 'Alto.mp3' },
  status: 'uploaded',
};

// A controlled upload: the spec answers (or leaves pending) as it needs.
const setUp = (
  options: {
    accessToken?: string | undefined;
    adds?: boolean[];
    file?: DeviceTrackFile;
  } = {},
) => {
  const uploads: Array<{
    options: UploadDriveFileResumableOptions;
    resolve: (result: DriveResumableUploadResult) => void;
  }> = [];
  const added: DeviceTrackUploaded[] = [];
  const adds = [...(options.adds ?? [true])];
  const dependencies: DeviceTrackDependencies = {
    chooseFile: async () => ({ file: options.file ?? FILE, status: 'chosen' }),
    upload: (request) =>
      new Promise((resolve) => {
        uploads.push({ options: request, resolve });
      }),
  };
  const box: { current: ReturnType<typeof useDeviceTrackUpload> | null } = {
    current: null,
  };
  const Harness = () => {
    box.current = useDeviceTrackUpload({
      accessToken: 'accessToken' in options ? options.accessToken : 'token',
      dependencies,
      onUploaded: async (result) => {
        added.push(result);

        return adds.shift() ?? true;
      },
    });

    return null;
  };
  let renderer: ReturnType<typeof create> | undefined;

  act(() => {
    renderer = create(createElement(Harness));
  });

  const flow = () => {
    if (!box.current) {
      throw new Error('The hook did not render.');
    }

    return box.current;
  };

  return { added, flow, renderer: () => renderer, uploads };
};

// Lets the add that follows an upload finish.
const settle = () =>
  act(async () => {
    await Promise.resolve();
  });

describe('useDeviceTrackUpload', () => {
  it('uploads the chosen file to the chosen folder and adds it to the library', async () => {
    const { added, flow, uploads } = setUp();

    await act(async () => flow().chooseFile());
    assert.equal(flow().state.step, 'folder');

    act(() => flow().chooseFolder(TARGET));
    assert.equal(flow().state.step, 'uploading');
    assert.equal(uploads[0].options.folderId, 'folder-1');
    assert.equal(uploads[0].options.name, 'Alto.mp3');
    assert.equal(uploads[0].options.mimeType, 'audio/mpeg');
    assert.equal(uploads[0].options.source.size, 1000);

    act(() => uploads[0].options.onProgress?.(500, 1000));
    assert.deepEqual(flow().state.progress, {
      totalBytes: 1000,
      uploadedBytes: 500,
    });

    await act(async () => uploads[0].resolve(UPLOADED));
    await settle();

    assert.equal(flow().state.step, 'added');
    assert.equal(added.length, 1);
    assert.equal(added[0].uploaded.id, 'drive-1');
    assert.equal(added[0].target.folderName, 'Rehearsals');
  });

  it('keeps a refused file on the file step without uploading', async () => {
    const { flow, uploads } = setUp({
      file: { ...FILE, mimeType: 'video/mp4', name: 'Clip.mp4' },
    });

    await act(async () => flow().chooseFile());

    assert.equal(flow().state.step, 'file');
    assert.equal(flow().state.refusal, 'unsupported-type');
    assert.equal(uploads.length, 0);
  });

  it('cancels with the signal and goes back to the folder step', async () => {
    const { flow, uploads } = setUp();

    await act(async () => flow().chooseFile());
    act(() => flow().chooseFolder(TARGET));
    act(() => flow().cancelUpload());

    assert.equal(uploads[0].options.signal?.aborted, true);

    await act(async () => uploads[0].resolve({ status: 'aborted' }));

    assert.equal(flow().state.step, 'folder');
  });

  it('continues a failed upload from its session on retry', async () => {
    const { flow, uploads } = setUp();

    await act(async () => flow().chooseFile());
    act(() => flow().chooseFolder(TARGET));
    await act(async () =>
      uploads[0].resolve({
        reason: 'offline',
        resumeUri: 'session-1',
        status: 'failed',
      }),
    );

    assert.equal(flow().state.failure, 'offline');

    act(() => flow().retry());

    assert.equal(uploads.length, 2);
    assert.equal(uploads[1].options.resumeUri, 'session-1');
  });

  it('retries only the add when the library could not take the saved file', async () => {
    const { added, flow, uploads } = setUp({ adds: [false, true] });

    await act(async () => flow().chooseFile());
    act(() => flow().chooseFolder(TARGET));
    await act(async () => uploads[0].resolve(UPLOADED));
    await settle();

    assert.equal(flow().state.failure, 'not-added');

    await act(async () => flow().retry());

    assert.equal(uploads.length, 1);
    assert.equal(added.length, 2);
    assert.equal(flow().state.step, 'added');
  });

  it('asks for permission when there is no session', async () => {
    const { flow, uploads } = setUp({ accessToken: undefined });

    await act(async () => flow().chooseFile());
    await act(async () => flow().chooseFolder(TARGET));

    assert.equal(uploads.length, 0);
    assert.equal(flow().state.failure, 'needs-write-access');
  });

  it('aborts the upload when the sheet closes, and ignores the late answer', async () => {
    const { added, flow, renderer, uploads } = setUp();

    await act(async () => flow().chooseFile());
    act(() => flow().chooseFolder(TARGET));
    act(() => renderer()?.unmount());

    assert.equal(uploads[0].options.signal?.aborted, true);

    await act(async () => uploads[0].resolve(UPLOADED));

    assert.equal(added.length, 0);
  });
});
