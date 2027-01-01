import { useCallback, useEffect, useState } from 'react';
import type { DriveBundleListing } from '@org/google-drive';

import {
  describeRecordingRestoreOutcome,
  sumRecordingUploadBytes,
} from './bundle-flow-model';
import { describeMarksOutcome } from './marks-copy-model';
import { buildImportPreview, runImport } from './import-bundle';
import { listBundleChoices, readBundle, readDeviceBundle } from './read-bundle';
import { replaceLibraryFromBundle } from './replace-library';
import {
  hasDrive,
  type BundleImportDependencies,
} from './bundle-service-types';
import { CAN_IMPORT_FROM_DEVICE } from './device-library-file';
import { toListedState } from './restore-import-list-model';
import { chooseDeviceFile } from '../sheet-music/save-to-drive/choose-device-file';
import { useAbortableTask } from './use-abortable-task';
import { useCreateDestinationFolder } from './use-create-destination-folder';
import type {
  FlowMode,
  ReadOk,
  RestoreImportState,
} from './restore-import-state';

export type { FlowMode, RestoreImportState } from './restore-import-state';

const LIBRARY_FILE_ACCEPT = '.json,application/json';

type Options = {
  /** `drive` is null without a session; only an import from the device works then. */
  deps: BundleImportDependencies;
  hasWriteAccess: boolean;
  requestWriteAccess: () => void;
};

/**
 * The Restore from backup and Import shared library flows. They share the
 * list, the read and the additive import; restore adds the Add or Replace
 * choice, and Replace is the only step that needs the write permission. Import
 * also takes a file from the device, with or without a Drive session.
 */
export const useRestoreImportFlow = ({
  deps,
  hasWriteAccess,
  requestWriteAccess,
}: Options) => {
  const [state, setState] = useState<RestoreImportState>({ step: 'closed' });
  const task = useAbortableTask();

  const open = useCallback(
    async (mode: FlowMode) => {
      const options = {
        mode,
        canUseDevice: mode === 'import' && CAN_IMPORT_FROM_DEVICE,
      };

      if (!hasDrive(deps)) {
        setState(toListedState({ status: 'no-session' }, options));

        return;
      }

      setState({ step: 'loading', mode });

      const listed = await task.run((signal) =>
        listBundleChoices(deps, signal),
      );

      if (listed.status !== 'cancelled') {
        setState(toListedState(listed, options));
      }
    },
    [deps, task],
  );

  const toPreview = useCallback(
    async (mode: FlowMode, read: ReadOk) => {
      setState({ step: 'reading', mode });

      const preview = await task.run((signal) =>
        buildImportPreview(deps, {
          bundle: read.bundle,
          bundleName: read.bundleName,
          droppedTotal: read.droppedTotal,
          droppedDetails: read.droppedDetails,
          signal,
        }),
      );

      if ('status' in preview) {
        return;
      }

      setState({
        step: 'preview',
        mode,
        read,
        preview,
        restoreRecordings: false,
      });
    },
    [deps, task],
  );

  const pick = useCallback(
    async (mode: FlowMode, listing: DriveBundleListing) => {
      if (!hasDrive(deps)) {
        return;
      }

      setState({ step: 'reading', mode });

      const read = await task.run((signal) =>
        readBundle(deps, listing, signal),
      );

      if (read.status === 'cancelled') {
        return;
      }

      if (read.status === 'refused') {
        setState({ step: 'refused', message: read.message });
      } else if (read.status === 'failed') {
        setState({ step: 'failed', message: read.message, librarySafe: true });
      } else if (mode === 'restore' && read.isOwn) {
        setState({ step: 'choose', read, choice: null });
      } else {
        await toPreview(mode, read);
      }
    },
    [deps, task, toPreview],
  );

  /** Called from a tap: the browser opens its file chooser only then. */
  const pickFromDevice = useCallback(async () => {
    const choice = await chooseDeviceFile(LIBRARY_FILE_ACCEPT);

    if (choice.status !== 'chosen') {
      return;
    }

    setState({ step: 'reading', mode: 'import' });

    const read = await task.run((signal) =>
      readDeviceBundle(choice.file, signal),
    );

    if (read.status === 'cancelled') {
      return;
    }

    if (read.status === 'ok') {
      await toPreview('import', read);
    } else {
      setState(
        read.status === 'refused'
          ? { step: 'refused', message: read.message }
          : {
              step: 'failed',
              message: 'The file could not be read.',
              librarySafe: true,
            },
      );
    }
  }, [task, toPreview]);

  const toggleRestoreRecordings = useCallback(() => {
    setState((current) =>
      current.step === 'preview' ||
      current.step === 'confirm-replace' ||
      current.step === 'permission'
        ? { ...current, restoreRecordings: !current.restoreRecordings }
        : current,
    );
  }, []);

  const choose = useCallback((choice: 'add' | 'replace') => {
    setState((current) =>
      current.step === 'choose' ? { ...current, choice } : current,
    );
  }, []);

  /** The safety backup saves every recording; the size is what would upload. */
  const toConfirmReplace = useCallback(
    async (read: ReadOk, restoreRecordings = false) => {
      const recordings = await deps.library.recordings();

      setState({
        step: 'confirm-replace',
        read,
        uploadBytes: sumRecordingUploadBytes(recordings),
        restoreRecordings,
      });
    },
    [deps],
  );

  const continueChoice = useCallback(() => {
    if (state.step !== 'choose' || !state.choice) {
      return;
    }

    if (state.choice === 'add') {
      void toPreview('restore', state.read);
    } else {
      void toConfirmReplace(state.read);
    }
  }, [state, toConfirmReplace, toPreview]);

  const chooseDestination = useCallback(async () => {
    if (state.step !== 'preview') {
      return;
    }

    const library = await deps.library.load();

    setState({
      step: 'destination',
      read: state.read,
      preview: state.preview,
      library,
      restoreRecordings: state.restoreRecordings,
    });
  }, [deps, state]);

  const createFolder = useCreateDestinationFolder(deps, setState);

  const startImport = useCallback(
    async (destinationId: string) => {
      if (state.step !== 'destination') {
        return;
      }

      const { preview, restoreRecordings } = state;

      setState({ step: 'running', kind: 'import', phase: null });

      const run = await task.run((signal) =>
        runImport(deps, {
          preview,
          destinationFolderId: destinationId,
          restoreRecordings,
          signal,
          onPhase: (phase) =>
            setState((current) =>
              current.step === 'running' ? { ...current, phase } : current,
            ),
        }),
      );

      if (run.status === 'cancelled') {
        setState({ step: 'closed' });

        return;
      }

      const failed = run.result.outcomes.find(
        ({ status }) => status === 'failed',
      );

      setState({
        step: 'import-done',
        needsAccessCount: run.plan.summary.needsAccessTracks,
        folderName: run.plan.rootFolder.name,
        failedMessage: failed?.error ?? null,
        wasCancelled: run.result.status === 'cancelled',
        recordingsLine: describeRecordingRestoreOutcome(run.recordings),
        marksLine: describeMarksOutcome(run.marks),
      });
    },
    [deps, state, task],
  );

  /**
   * The picker closes itself after `Add here`, by which time the import is
   * running; only a picker still open closes the flow (nothing runs yet).
   */
  const closeDestination = useCallback(() => {
    setState((current) =>
      current.step === 'destination' ? { step: 'closed' } : current,
    );
  }, []);

  const startReplace = useCallback(
    async (read: ReadOk, restoreRecordings: boolean) => {
      if (!hasDrive(deps)) {
        return;
      }

      if (!hasWriteAccess) {
        setState({ step: 'permission', read, restoreRecordings });

        return;
      }

      setState({ step: 'running', kind: 'replace', phase: null });

      const result = await task.run((signal) =>
        replaceLibraryFromBundle(deps, {
          bundle: read.bundle,
          bundleName: read.bundleName,
          isOwn: read.isOwn,
          restoreRecordings,
          signal,
          onProgress: (phase) =>
            setState((current) =>
              current.step === 'running' ? { ...current, phase } : current,
            ),
        }),
      );

      if (result.status === 'cancelled') {
        setState({ step: 'closed' });
      } else if (result.status === 'failed') {
        // The safety backup came first, so a failure leaves the library as it was.
        setState({
          step: 'failed',
          message: result.message,
          librarySafe: true,
        });
      } else {
        setState({
          step: 'replace-done',
          safetyBackupName: result.safetyBackupName,
          recordingsLine: describeRecordingRestoreOutcome(result.recordings),
          marksLine: describeMarksOutcome(result.marks),
        });
      }
    },
    [deps, hasWriteAccess, task],
  );

  const confirmReplace = useCallback(() => {
    if (state.step === 'confirm-replace') {
      void startReplace(state.read, state.restoreRecordings);
    }
  }, [startReplace, state]);

  useEffect(() => {
    if (state.step === 'permission' && hasWriteAccess) {
      void toConfirmReplace(state.read, state.restoreRecordings);
    }
  }, [hasWriteAccess, state, toConfirmReplace]);

  const close = useCallback(() => {
    task.cancel();
    setState({ step: 'closed' });
  }, [task]);

  return {
    state,
    open,
    pick,
    pickFromDevice,
    isDriveConnected: hasDrive(deps),
    choose,
    continueChoice,
    chooseDestination,
    createFolder,
    closeDestination,
    toggleRestoreRecordings,
    // Their audio is in Drive, so without a session they can't be brought back.
    recordingsSupported: hasDrive(deps) && deps.library.recordingsSupported(),
    startImport,
    confirmReplace,
    close,
    allowSaving: requestWriteAccess,
    cancel: task.cancel,
  };
};
