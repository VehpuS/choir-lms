import type { DriveDiscoveryResult } from '@org/google-drive';

import { pluralize } from '../../library/bundle/bundle-flow-model';
import type { DriveImportMode } from '../../library/saved-rehearsal-library/drive-import-planner';
import type { DriveImportReviewSummary } from '../../library/saved-rehearsal-library/drive-import-status';
import type { DriveImportControllerState } from '../../library/saved-rehearsal-library/use-drive-import-controller';
import { getDriveImportProgressCopy } from './drive-import-progress-model';
import { getDriveImportReviewSummaryStatusCopy } from './screen-copy';

export const DEFAULT_DRIVE_IMPORT_MODE: DriveImportMode = 'preserve-structure';

export type DriveImportReviewSummaryRow = {
  key: keyof DriveImportReviewSummary;
  label: string;
  value: number;
};

export const hasFolderInSelection = (
  selection: readonly DriveDiscoveryResult[],
) => selection.some((result) => result.kind === 'folder');

export const resolveDriveImportReviewMode = (options: {
  hasFolderSelection: boolean;
  selectedMode: DriveImportMode | null;
}): DriveImportMode => {
  if (!options.hasFolderSelection) {
    return 'flatten';
  }

  return options.selectedMode ?? DEFAULT_DRIVE_IMPORT_MODE;
};

export const buildDriveImportReviewSummaryRows = (
  reviewSummary: DriveImportReviewSummary,
): DriveImportReviewSummaryRow[] => [
  {
    key: 'foldersToCreate',
    label: 'Folders to create',
    value: reviewSummary.foldersToCreate,
  },
  {
    key: 'newTracks',
    label: 'New tracks',
    value: reviewSummary.newTracks,
  },
  {
    key: 'reusableTracks',
    label: 'Reused tracks',
    value: reviewSummary.reusableTracks,
  },
  {
    key: 'alreadyPresentTracks',
    label: 'Already in destination',
    value: reviewSummary.alreadyPresentTracks,
  },
  {
    key: 'unsupportedFiles',
    label: 'Unsupported files skipped',
    value: reviewSummary.unsupportedFiles,
  },
  {
    key: 'collapsedOverlaps',
    label: 'Overlapping selections collapsed',
    value: reviewSummary.collapsedOverlaps,
  },
];

/**
 * The plan in one line for the summary bar. New tracks always lead, even when
 * there are none; the other counts show only when they are not zero.
 */
export const describeDriveImportReviewSummary = (
  summary: DriveImportReviewSummary,
): string =>
  [
    summary.newTracks > 0
      ? pluralize(summary.newTracks, 'new track')
      : 'No new tracks',
    summary.foldersToCreate > 0
      ? pluralize(summary.foldersToCreate, 'new folder')
      : null,
    summary.reusableTracks > 0 ? `${summary.reusableTracks} reused` : null,
    summary.alreadyPresentTracks > 0
      ? `${summary.alreadyPresentTracks} already here`
      : null,
    summary.unsupportedFiles > 0 ? `${summary.unsupportedFiles} skipped` : null,
  ]
    .filter((part) => part !== null)
    .join(', ');

export type DriveImportSummaryBarCopy = {
  detail: string;
  isPlanning: boolean;
  title: string;
  tone: 'danger' | 'neutral';
};

/** What the summary bar says while the plan is made, once it is, or if it fails. */
export const getDriveImportSummaryBarCopy = (
  state: DriveImportControllerState,
  selectedCount: number,
): DriveImportSummaryBarCopy => {
  const selected = `${pluralize(selectedCount, 'item')} selected`;

  switch (state.status) {
    case 'preparing': {
      const { completedItems, phaseLabel, totalItems } =
        getDriveImportProgressCopy(state.progress);

      return {
        detail:
          // The plan reads the selected folders; without any there is no count.
          totalItems
            ? `${completedItems} of ${pluralize(totalItems, 'folder')}`
            : selected,
        isPlanning: true,
        title: phaseLabel,
        tone: 'neutral',
      };
    }
    case 'review':
      return {
        detail: selected,
        isPlanning: false,
        title: describeDriveImportReviewSummary(state.reviewSummary),
        tone: 'neutral',
      };
    case 'error':
      return {
        detail: state.message,
        isPlanning: false,
        title: getDriveImportReviewSummaryStatusCopy('error'),
        tone: 'danger',
      };
    default:
      return {
        detail: selected,
        isPlanning: false,
        title: getDriveImportReviewSummaryStatusCopy('idle'),
        tone: 'neutral',
      };
  }
};
