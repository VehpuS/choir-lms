import type { DriveLibraryStatusCopy } from '../../drive/utils/drive-library-view-model';

type StatusTone = DriveLibraryStatusCopy['tone'];

const isActionableStatusTone = (tone: StatusTone) => {
  return tone === 'error' || tone === 'warning';
};

export const shouldShowSavedLibraryStatusCard = (options: {
  /** The view lists something other than tracks and says itself when it is empty. */
  hasOwnEmptyState?: boolean;
  isLoading: boolean;
  isSearchPanelVisible: boolean;
  savedSourceCount: number;
  statusTone: StatusTone;
}) => {
  if (options.isSearchPanelVisible) {
    return false;
  }

  if (isActionableStatusTone(options.statusTone)) {
    return true;
  }

  return (
    options.savedSourceCount === 0 &&
    !options.isLoading &&
    !options.hasOwnEmptyState
  );
};

export const shouldShowPlaybackStatusCard = (options: {
  /** The issue already shows on its own Files row. */
  isIssueShownOnRow?: boolean;
  isSearchPanelVisible: boolean;
  statusTone: StatusTone | null;
}) => {
  return (
    !options.isSearchPanelVisible &&
    !options.isIssueShownOnRow &&
    options.statusTone !== null &&
    isActionableStatusTone(options.statusTone)
  );
};
