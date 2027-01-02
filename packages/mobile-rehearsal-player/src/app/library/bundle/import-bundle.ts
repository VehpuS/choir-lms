import type { LibraryBundle } from '@org/audio-library-models';
import {
  executeLibraryBundleImport,
  planLibraryBundleImport,
  REHEARSAL_LIBRARY_ROOT_FOLDER_ID,
  resolveLibraryBundleImportFolderName,
  type LibraryBundleImportOptions,
  type LibraryBundleImportPlan,
  type LibraryBundleImportProgress,
  type LibraryBundleImportResult,
  type LibraryBundleInput,
} from '@org/audio-library-runtime';

import {
  hasDrive,
  type BundleCancelled,
  type BundleImportDependencies,
  type BundleProgress,
} from './bundle-service-types';
import { addMarks, type MarksRestoreOutcome } from './restore-bundle-marks';
import {
  restoreBundleRecordings,
  type RecordingRestoreOutcome,
} from './restore-bundle-recordings';

export type ImportPreview = {
  bundle: LibraryBundle;
  bundleName: string;
  droppedTotal: number;
  droppedDetails: number;
  /** Stable for this import and its retries, so a retry does not duplicate. */
  importId: string;
  /** Fixed at preview time: a retry recognises its own earlier writes by it. */
  importedAt: string;
  /** Drive files the user could not open at preview time. */
  needsAccessDriveFileIds: ReadonlySet<string>;
  /** Drive files whose access is not known: no Drive session, offline, or a failed check. */
  uncheckedFileCount: number;
  plan: LibraryBundleImportPlan;
};

const DEFAULT_DESTINATION = REHEARSAL_LIBRARY_ROOT_FOLDER_ID;

const toImportState = (
  input: LibraryBundleInput,
): LibraryBundleImportOptions['state'] => ({
  entityCollections: {
    sources: [...input.sources],
    loops: [...input.loops],
    playlists: [...input.playlists],
    composites: [...input.composites],
    sheetMusic: [...input.sheetMusic],
  },
  tree: input.tree,
});

/** The folder this import would make for itself in `destinationFolderId`. */
export const describeImportFolderName = (
  preview: Pick<ImportPreview, 'bundle' | 'importedAt'>,
  library: LibraryBundleInput,
  destinationFolderId: string,
) =>
  resolveLibraryBundleImportFolderName({
    bundle: preview.bundle,
    destinationFolderId,
    importedAt: preview.importedAt,
    state: toImportState(library),
  });

const planFor = async (
  deps: BundleImportDependencies,
  preview: Pick<
    ImportPreview,
    | 'bundle'
    | 'bundleName'
    | 'importId'
    | 'importedAt'
    | 'needsAccessDriveFileIds'
  >,
  destinationFolderId: string,
) => {
  const input = await deps.library.load();

  return planLibraryBundleImport({
    bundle: preview.bundle,
    bundleName: preview.bundleName,
    destinationFolderId,
    importId: preview.importId,
    importedAt: preview.importedAt,
    ownerId: deps.library.ownerId,
    state: toImportState(input),
    needsAccessDriveFileIds: preview.needsAccessDriveFileIds,
  });
};

/**
 * Probes which of the bundle's files the user can open (only those the
 * library does not already hold) and plans the import, writing nothing. A
 * probe that cannot decide is never treated as `needs-access`.
 */
export const buildImportPreview = async (
  deps: BundleImportDependencies,
  options: {
    bundle: LibraryBundle;
    bundleName: string;
    droppedTotal: number;
    droppedDetails: number;
    signal?: AbortSignal;
  },
): Promise<ImportPreview | BundleCancelled> => {
  const now = (deps.now?.() ?? new Date()).toISOString();
  const input = await deps.library.load();
  const known = new Set(input.sources.map((source) => source.driveFileId));
  const toProbe = [
    ...new Set(
      options.bundle.sources
        .map((source) => source.driveFileId)
        // A YouTube track has no Drive file to check.
        .filter((id) => id !== '' && !known.has(id)),
    ),
  ];
  const probe = hasDrive(deps)
    ? await deps.drive.probe(toProbe, options.signal)
    : null;

  if (probe?.aborted || options.signal?.aborted) {
    return { status: 'cancelled' };
  }

  const idsWithAccess = (wanted: 'needs-access' | 'unknown') =>
    toProbe.filter((id) => (probe?.access.get(id) ?? 'unknown') === wanted);
  const needsAccessDriveFileIds = new Set(idsWithAccess('needs-access'));
  const importId = deps.createId?.() ?? now;
  const base = {
    bundle: options.bundle,
    bundleName: options.bundleName,
    importId,
    importedAt: now,
    needsAccessDriveFileIds,
  };

  return {
    ...base,
    droppedTotal: options.droppedTotal,
    droppedDetails: options.droppedDetails,
    uncheckedFileCount: idsWithAccess('unknown').length,
    plan: await planFor(deps, base, DEFAULT_DESTINATION),
  };
};

export type ImportRunResult =
  | {
      status: 'done';
      result: LibraryBundleImportResult;
      plan: LibraryBundleImportPlan;
      recordings: RecordingRestoreOutcome | null;
      marks: MarksRestoreOutcome;
    }
  | BundleCancelled;

/** Applies the import at the chosen destination, then reloads what the screens hold. */
export const runImport = async (
  deps: BundleImportDependencies,
  options: {
    preview: ImportPreview;
    destinationFolderId: string;
    /** Also bring the bundle's recordings back from Drive (web only). */
    restoreRecordings?: boolean;
    signal?: AbortSignal;
    onProgress?: (progress: LibraryBundleImportProgress) => void;
    onPhase?: BundleProgress;
  },
): Promise<ImportRunResult> => {
  const plan = await planFor(
    deps,
    options.preview,
    options.destinationFolderId,
  );
  const result = await executeLibraryBundleImport({
    ownerId: deps.library.ownerId,
    plan,
    repository: deps.library.repository,
    signal: options.signal,
    onProgress: options.onProgress,
  });

  await deps.library.onLibraryChanged();

  if (
    result.status === 'cancelled' &&
    result.outcomes.every(({ status }) => status !== 'done')
  ) {
    return { status: 'cancelled' };
  }

  const marks =
    result.status === 'completed'
      ? await addMarks(deps, options.preview.bundle)
      : { status: 'none' as const };
  // Only a finished import has the tracks and loops the recordings attach to.
  const recordings =
    options.restoreRecordings && result.status === 'completed' && hasDrive(deps)
      ? await restoreBundleRecordings(deps, {
          bundle: options.preview.bundle,
          idMaps: plan.idMaps,
          signal: options.signal,
          onProgress: options.onPhase,
        })
      : null;

  return { status: 'done', result, plan, recordings, marks };
};
