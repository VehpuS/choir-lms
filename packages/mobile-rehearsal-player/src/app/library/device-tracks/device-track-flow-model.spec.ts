import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { DeviceTrackCheck } from './device-track-file-model';
import {
  createDeviceTrackFlow,
  describeDeviceTrackFailure,
  describeDeviceTrackUpload,
  reduceDeviceTrackFlow,
  type DeviceTrackFlowEvent,
  type DeviceTrackFlowState,
} from './device-track-flow-model';

const accepted: DeviceTrackCheck = {
  file: {
    mimeType: 'audio/mpeg',
    name: 'Alto.mp3',
    readRange: async () => new Uint8Array(),
    size: 1000,
  },
  mimeType: 'audio/mpeg',
  status: 'accepted',
};
const target = { folderId: 'folder-1', folderName: 'Rehearsals' };

const run = (...events: DeviceTrackFlowEvent[]): DeviceTrackFlowState =>
  events.reduce(reduceDeviceTrackFlow, createDeviceTrackFlow());

const uploading: DeviceTrackFlowEvent[] = [
  { check: accepted, type: 'file-checked' },
  { target, type: 'folder-chosen' },
];

describe('reduceDeviceTrackFlow', () => {
  it('moves from a checked file to the folder, the upload and the add', () => {
    assert.equal(run({ check: accepted, type: 'file-checked' }).step, 'folder');

    const started = run(...uploading);

    assert.equal(started.step, 'uploading');
    assert.deepEqual(started.progress, { totalBytes: 1000, uploadedBytes: 0 });

    const adding = run(...uploading, {
      result: {
        file: { id: 'drive-1', name: 'Alto.mp3' },
        status: 'uploaded',
      },
      type: 'upload-finished',
    });

    assert.equal(adding.step, 'adding');
    assert.equal(adding.uploaded?.id, 'drive-1');
    assert.equal(
      reduceDeviceTrackFlow(adding, { didAdd: true, type: 'add-finished' })
        .step,
      'added',
    );
  });

  it('keeps the user on the file step with the reason for a refused file', () => {
    const state = run({
      check: { reason: 'too-large', status: 'refused' },
      type: 'file-checked',
    });

    assert.deepEqual(state, { refusal: 'too-large', step: 'file' });
    assert.equal(
      reduceDeviceTrackFlow(state, { check: accepted, type: 'file-checked' })
        .refusal,
      undefined,
    );
  });

  it('records progress only while uploading', () => {
    const state = run(...uploading, {
      totalBytes: 1000,
      type: 'upload-progress',
      uploadedBytes: 400,
    });

    assert.equal(
      describeDeviceTrackUpload(state),
      'Saving Alto.mp3 to Rehearsals… 40%',
    );
    assert.equal(
      run({ totalBytes: 1, type: 'upload-progress', uploadedBytes: 1 })
        .progress,
      undefined,
    );
  });

  it('goes back to the folder step on a cancel', () => {
    const state = run(...uploading, {
      result: { status: 'aborted' },
      type: 'upload-finished',
    });

    assert.equal(state.step, 'folder');
    assert.equal(state.target, undefined);
  });

  it('keeps the session of a failed upload and continues it on retry', () => {
    const failed = run(...uploading, {
      result: { reason: 'offline', resumeUri: 'session-1', status: 'failed' },
      type: 'upload-finished',
    });

    assert.equal(failed.step, 'failed');
    assert.equal(failed.resumeUri, 'session-1');

    const retried = reduceDeviceTrackFlow(failed, { type: 'retry' });

    assert.equal(retried.step, 'uploading');
    assert.equal(retried.resumeUri, 'session-1');
    assert.equal(retried.failure, undefined);
  });

  it('retries only the add when the file already reached Drive', () => {
    const notAdded = run(
      ...uploading,
      {
        result: {
          file: { id: 'drive-1', name: 'Alto.mp3' },
          status: 'uploaded',
        },
        type: 'upload-finished',
      },
      { didAdd: false, type: 'add-finished' },
    );

    assert.equal(notAdded.failure, 'not-added');
    assert.equal(
      reduceDeviceTrackFlow(notAdded, { type: 'retry' }).step,
      'adding',
    );
    // A saved file is not uploaded again to another folder.
    assert.equal(
      reduceDeviceTrackFlow(notAdded, { type: 'change-folder' }).step,
      'failed',
    );
  });

  it('starts over on a new file, and ignores events out of step', () => {
    assert.deepEqual(
      reduceDeviceTrackFlow(run(...uploading), { type: 'change-file' }),
      { step: 'file' },
    );
    assert.equal(run({ target, type: 'folder-chosen' }).step, 'file');
    assert.equal(run({ didAdd: true, type: 'add-finished' }).step, 'file');
    assert.equal(run({ type: 'retry' }).step, 'file');
  });
});

describe('describeDeviceTrackFailure', () => {
  it('offers the step that fixes each failure', () => {
    assert.equal(
      describeDeviceTrackFailure('needs-write-access').action,
      'allow-saving',
    );
    assert.equal(
      describeDeviceTrackFailure('folder-not-writable').action,
      'change-folder',
    );
    assert.equal(describeDeviceTrackFailure('offline').action, 'retry');
    assert.equal(describeDeviceTrackFailure('not-added').action, 'retry');
    assert.equal(describeDeviceTrackFailure('too-large').action, 'close');
  });
});
