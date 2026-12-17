import type {
  DriveResumableUploadResult,
  DriveUploadFailureReason,
  DriveUploadedFile,
} from '@org/google-drive';

import type {
  DeviceTrackCheck,
  DeviceTrackRefusal,
} from './device-track-file-model';

export type AcceptedDeviceTrack = Extract<
  DeviceTrackCheck,
  { status: 'accepted' }
>;

export type DeviceTrackFolderTarget = { folderId: string; folderName: string };

/** An upload that went wrong, or a saved file the library could not take. */
export type DeviceTrackFailure = DriveUploadFailureReason | 'not-added';

export type DeviceTrackFlowState = {
  failure?: DeviceTrackFailure;
  file?: AcceptedDeviceTrack;
  /** Bytes Drive has stored, while uploading. */
  progress?: { totalBytes: number; uploadedBytes: number };
  refusal?: DeviceTrackRefusal;
  /** The session of a stopped upload, so `Try again` continues it. */
  resumeUri?: string;
  step: 'added' | 'adding' | 'failed' | 'file' | 'folder' | 'uploading';
  target?: DeviceTrackFolderTarget;
  /** The file in Drive, kept so a failed add is retried without uploading again. */
  uploaded?: DriveUploadedFile;
};

export type DeviceTrackFlowEvent =
  | { type: 'change-file' }
  | { type: 'change-folder' }
  | { check: DeviceTrackCheck; type: 'file-checked' }
  | { target: DeviceTrackFolderTarget; type: 'folder-chosen' }
  | { didAdd: boolean; type: 'add-finished' }
  | { type: 'retry' }
  | { totalBytes: number; type: 'upload-progress'; uploadedBytes: number }
  | { result: DriveResumableUploadResult; type: 'upload-finished' };

export const createDeviceTrackFlow = (): DeviceTrackFlowState => ({
  step: 'file',
});

const finishUpload = (
  state: DeviceTrackFlowState,
  result: DriveResumableUploadResult,
): DeviceTrackFlowState => {
  switch (result.status) {
    case 'aborted':
      // A cancel goes back to the folder step; a new folder starts over.
      return { file: state.file, step: 'folder' };
    case 'failed':
      return {
        ...state,
        failure: result.reason,
        progress: undefined,
        resumeUri: result.resumeUri,
        step: 'failed',
      };
    case 'uploaded':
      return {
        file: state.file,
        step: 'adding',
        target: state.target,
        uploaded: result.file,
      };
  }
};

/**
 * The steps of adding a track from this device, as a pure state machine:
 * choose and check the file, choose a Drive folder, upload it with progress
 * and a cancel, then add the Drive file to the library. A cancel or a failure
 * keeps what was done, so only the step that went wrong is repeated.
 */
export const reduceDeviceTrackFlow = (
  state: DeviceTrackFlowState,
  event: DeviceTrackFlowEvent,
): DeviceTrackFlowState => {
  switch (event.type) {
    case 'file-checked':
      if (state.step !== 'file') {
        return state;
      }

      return event.check.status === 'accepted'
        ? { file: event.check, step: 'folder' }
        : { refusal: event.check.reason, step: 'file' };
    case 'folder-chosen':
      return state.file && state.step === 'folder'
        ? {
            file: state.file,
            progress: { totalBytes: state.file.file.size, uploadedBytes: 0 },
            step: 'uploading',
            target: event.target,
          }
        : state;
    case 'upload-progress':
      return state.step === 'uploading'
        ? {
            ...state,
            progress: {
              totalBytes: event.totalBytes,
              uploadedBytes: event.uploadedBytes,
            },
          }
        : state;
    case 'upload-finished':
      return state.step === 'uploading'
        ? finishUpload(state, event.result)
        : state;
    case 'add-finished':
      if (state.step !== 'adding') {
        return state;
      }

      return event.didAdd
        ? { ...state, step: 'added' }
        : { ...state, failure: 'not-added', step: 'failed' };
    case 'retry':
      if (state.step !== 'failed') {
        return state;
      }

      if (state.uploaded) {
        return { ...state, failure: undefined, step: 'adding' };
      }

      return state.file && state.target
        ? {
            ...state,
            failure: undefined,
            progress: {
              totalBytes: state.file.file.size,
              uploadedBytes: 0,
            },
            step: 'uploading',
          }
        : state;
    case 'change-folder':
      return state.file && !state.uploaded
        ? { file: state.file, step: 'folder' }
        : state;
    case 'change-file':
      return createDeviceTrackFlow();
  }
};

export type DeviceTrackFailureAction =
  | 'allow-saving'
  | 'change-folder'
  | 'close'
  | 'retry';

export const describeDeviceTrackFailure = (
  failure: DeviceTrackFailure,
): {
  action: DeviceTrackFailureAction;
  actionLabel: string;
  message: string;
  title: string;
} => {
  switch (failure) {
    case 'needs-write-access':
      return {
        action: 'allow-saving',
        actionLabel: 'Allow saving',
        message:
          'Google Drive did not accept the file because the app does not have permission to add files yet.',
        title: 'Saving to Drive was not allowed',
      };
    case 'quota':
      return {
        action: 'change-folder',
        actionLabel: 'Choose another folder',
        message:
          'This Drive has no room left, or Google is limiting requests. Free some space, or save to a Drive with room.',
        title: 'Drive could not take the file',
      };
    case 'folder-not-writable':
      return {
        action: 'change-folder',
        actionLabel: 'Choose another folder',
        message:
          'You can only view that folder, or it no longer exists. Pick a folder you can add files to.',
        title: 'Cannot save to that folder',
      };
    case 'offline':
      return {
        action: 'retry',
        actionLabel: 'Try again',
        message:
          'Check your connection and try again. The upload continues where it stopped.',
        title: 'No connection',
      };
    case 'too-large':
      return {
        action: 'close',
        actionLabel: 'Done',
        message: 'Google Drive would not take a file this large.',
        title: 'This file is too large',
      };
    case 'not-added':
      return {
        action: 'retry',
        actionLabel: 'Try again',
        message:
          'The file is in your Drive, but the library could not be updated. Try again, or add it from Google Drive.',
        title: 'Saved, but not added to the library',
      };
    case 'unavailable':
      return {
        action: 'retry',
        actionLabel: 'Try again',
        message: 'Something went wrong reaching Drive. Nothing was added.',
        title: 'The file could not be saved',
      };
  }
};

/** `Saving Alto.mp3 to Rehearsals… 40%`. */
export const describeDeviceTrackUpload = (
  state: DeviceTrackFlowState,
): string => {
  const name = state.file?.file.name ?? 'the file';
  const folder = state.target?.folderName ?? 'Drive';
  const progress = state.progress;
  const percent =
    progress && progress.totalBytes > 0
      ? Math.min(
          100,
          Math.floor((progress.uploadedBytes / progress.totalBytes) * 100),
        )
      : 0;

  return `Saving ${name} to ${folder}… ${percent}%`;
};
