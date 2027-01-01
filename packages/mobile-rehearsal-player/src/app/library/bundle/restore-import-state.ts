import type { DriveBundleListing } from '@org/google-drive';

import type { LibraryBundleInput } from '@org/audio-library-runtime';

import type { ImportPreview } from './import-bundle';
import type { ReadBundleResult } from './read-bundle';
import type { BundlePhase } from './bundle-service-types';

export type FlowMode = 'restore' | 'import';
export type ReadOk = Extract<ReadBundleResult, { status: 'ok' }>;

/** Why no file from Drive is listed, when that isn't "there are none". */
export type DriveNote = { title: string; message: string };

export type RestoreImportState =
  | { step: 'closed' }
  | { step: 'loading'; mode: FlowMode }
  | {
      step: 'list';
      mode: FlowMode;
      bundles: DriveBundleListing[];
      /** Import only. */
      driveNote: DriveNote | null;
    }
  /** Restore only: the user picks Add or Replace; neither is preselected. */
  | { step: 'choose'; read: ReadOk; choice: 'add' | 'replace' | null }
  | { step: 'reading'; mode: FlowMode }
  | {
      step: 'preview';
      mode: FlowMode;
      read: ReadOk;
      preview: ImportPreview;
      restoreRecordings: boolean;
    }
  | {
      step: 'destination';
      read: ReadOk;
      preview: ImportPreview;
      /**
       * The library as it was when the picker opened, plus the folders made in
       * the picker; the picker browses its tree.
       */
      library: LibraryBundleInput;
      restoreRecordings: boolean;
    }
  | {
      step: 'confirm-replace';
      read: ReadOk;
      uploadBytes: number;
      restoreRecordings: boolean;
    }
  | { step: 'permission'; read: ReadOk; restoreRecordings: boolean }
  | { step: 'running'; kind: 'import' | 'replace'; phase: BundlePhase | null }
  | {
      step: 'import-done';
      needsAccessCount: number;
      folderName: string;
      failedMessage: string | null;
      wasCancelled: boolean;
      recordingsLine: string | null;
      marksLine: string | null;
    }
  | {
      step: 'replace-done';
      safetyBackupName: string;
      recordingsLine: string | null;
      marksLine: string | null;
    }
  | { step: 'refused'; message: string }
  | { step: 'failed'; message: string; librarySafe: boolean };
