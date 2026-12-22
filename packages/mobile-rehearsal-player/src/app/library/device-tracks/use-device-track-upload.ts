import {
  uploadDriveFileResumable,
  type DriveResumableUploadResult,
  type DriveUploadedFile,
} from '@org/google-drive';
import { useCallback, useEffect, useReducer, useRef } from 'react';

import { chooseDeviceTrack } from './choose-device-track';
import {
  checkDeviceTrackFile,
  type DeviceTrackChoice,
} from './device-track-file-model';
import {
  createDeviceTrackFlow,
  reduceDeviceTrackFlow,
  type AcceptedDeviceTrack,
  type DeviceTrackFolderTarget,
} from './device-track-flow-model';

/** What the flow calls outside itself; the spec swaps in fakes. */
export type DeviceTrackDependencies = {
  chooseFile: () => Promise<DeviceTrackChoice>;
  upload: typeof uploadDriveFileResumable;
};

const defaultDependencies: DeviceTrackDependencies = {
  chooseFile: chooseDeviceTrack,
  upload: uploadDriveFileResumable,
};

const MISSING_TOKEN_RESULT: DriveResumableUploadResult = {
  reason: 'needs-write-access',
  status: 'failed',
};

export type DeviceTrackUploaded = {
  file: AcceptedDeviceTrack;
  target: DeviceTrackFolderTarget;
  uploaded: DriveUploadedFile;
};

type UseDeviceTrackUploadOptions = {
  accessToken: string | undefined;
  dependencies?: DeviceTrackDependencies;
  /** Adds the saved Drive file to the library; false if it could not. */
  onUploaded: (result: DeviceTrackUploaded) => Promise<boolean>;
};

/**
 * Runs `Add from this device`: choose and check an audio file, choose a Drive
 * folder, upload it a chunk at a time with progress and a cancel, then hand the
 * Drive file to the caller to add to the library. The upload is aborted if the
 * sheet closes, and a late answer after that is ignored.
 */
export const useDeviceTrackUpload = ({
  accessToken,
  dependencies = defaultDependencies,
  onUploaded,
}: UseDeviceTrackUploadOptions) => {
  const [state, dispatch] = useReducer(
    reduceDeviceTrackFlow,
    undefined,
    createDeviceTrackFlow,
  );
  const controllerRef = useRef<AbortController | null>(null);
  const isMountedRef = useRef(true);
  const onUploadedRef = useRef(onUploaded);

  onUploadedRef.current = onUploaded;

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
      controllerRef.current?.abort();
    };
  }, []);

  const add = useCallback(async (result: DeviceTrackUploaded) => {
    const didAdd = await onUploadedRef.current(result);

    if (isMountedRef.current) {
      dispatch({ didAdd, type: 'add-finished' });
    }
  }, []);

  const upload = useCallback(
    async (
      file: AcceptedDeviceTrack,
      target: DeviceTrackFolderTarget,
      resumeUri?: string,
    ) => {
      const controller = new AbortController();

      controllerRef.current = controller;

      const result = accessToken
        ? await dependencies.upload({
            accessToken,
            folderId: target.folderId,
            mimeType: file.mimeType,
            name: file.file.name,
            onProgress: (uploadedBytes, totalBytes) => {
              if (isMountedRef.current) {
                dispatch({
                  totalBytes,
                  type: 'upload-progress',
                  uploadedBytes,
                });
              }
            },
            resumeUri,
            signal: controller.signal,
            source: { read: file.file.readRange, size: file.file.size },
          })
        : MISSING_TOKEN_RESULT;

      controllerRef.current = null;

      if (!isMountedRef.current) {
        return;
      }

      dispatch({ result, type: 'upload-finished' });

      if (result.status === 'uploaded') {
        await add({ file, target, uploaded: result.file });
      }
    },
    [accessToken, add, dependencies],
  );

  const chooseFile = useCallback(async () => {
    const choice = await dependencies.chooseFile();

    if (!isMountedRef.current || choice.status === 'cancelled') {
      return;
    }

    dispatch({
      check:
        choice.status === 'chosen'
          ? checkDeviceTrackFile(choice.file)
          : { reason: 'unsupported-type', status: 'refused' },
      type: 'file-checked',
    });
  }, [dependencies]);

  return {
    cancelUpload: () => controllerRef.current?.abort(),
    changeFile: () => dispatch({ type: 'change-file' }),
    changeFolder: () => dispatch({ type: 'change-folder' }),
    chooseFile,
    chooseFolder: (target: DeviceTrackFolderTarget) => {
      dispatch({ target, type: 'folder-chosen' });

      if (state.file && state.step === 'folder') {
        void upload(state.file, target);
      }
    },
    retry: () => {
      if (state.step !== 'failed' || !state.file || !state.target) {
        return;
      }

      dispatch({ type: 'retry' });

      if (state.uploaded) {
        void add({
          file: state.file,
          target: state.target,
          uploaded: state.uploaded,
        });
      } else {
        void upload(state.file, state.target, state.resumeUri);
      }
    },
    state,
  };
};
