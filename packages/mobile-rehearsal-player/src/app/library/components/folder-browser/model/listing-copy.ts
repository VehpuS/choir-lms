import type { FolderBrowserFailure, FolderBrowserListingMode } from './types';

export type FolderBrowserFailureCopy = {
  action: 'reconnect' | 'retry';
  actionLabel: string;
  message: string;
  title: string;
};

const FAILURE_COPY: Record<FolderBrowserFailure, FolderBrowserFailureCopy> = {
  'needs-drive-access': {
    action: 'reconnect',
    actionLabel: 'Reconnect Drive',
    message: 'Reconnect, then this folder loads again.',
    title: 'Drive access is needed',
  },
  unavailable: {
    action: 'retry',
    actionLabel: 'Try again',
    message: 'Check your connection and try again.',
    title: 'This folder could not be loaded',
  },
};

export const getFolderBrowserFailureCopy = (
  reason: FolderBrowserFailure,
): FolderBrowserFailureCopy => FAILURE_COPY[reason];

/** The empty-folder line. `pick-item` callers pass their own (`No sheet music…`). */
export const getFolderBrowserEmptyMessage = (
  mode: FolderBrowserListingMode<unknown>['kind'],
  options: { canCreateFolder?: boolean; verb?: string } = {},
): string => {
  if (mode === 'browse') {
    return 'This folder is empty.';
  }

  if (mode === 'pick-item') {
    return 'Nothing to choose here. Open a folder or search by name.';
  }

  const commit = options.verb ? `${options.verb} here` : null;
  const create = options.canCreateFolder ? 'make a new folder' : null;
  const hint = [commit, create].filter((part) => part !== null).join(', or ');

  return hint ? `No folders here. ${hint}.` : 'No folders here.';
};
