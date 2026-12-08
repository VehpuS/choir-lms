import type {
  FolderBrowserEntry,
  FolderBrowserFailure,
  FolderBrowserListingMode,
} from './types';

/**
 * The listing of the folder (or search) being shown. Every action carries the
 * request it answers, and an answer to any request but the latest is dropped,
 * so a slow reply for a folder the user has left never replaces the new one.
 */
export type FolderBrowserListingState<Item> =
  | { status: 'loading'; requestId: number }
  | {
      status: 'ready';
      requestId: number;
      entries: readonly FolderBrowserEntry<Item>[];
      /** Set while more pages remain. */
      nextToken?: string;
      isLoadingMore: boolean;
      /** A later page failed; the rows loaded so far stay. */
      pageFailure?: FolderBrowserFailure;
    }
  | { status: 'failed'; requestId: number; reason: FolderBrowserFailure };

export type FolderBrowserListingAction<Item> =
  | { type: 'load-started'; requestId: number }
  | { type: 'load-more-started'; requestId: number }
  | {
      type: 'page-loaded';
      requestId: number;
      entries: readonly FolderBrowserEntry<Item>[];
      nextToken?: string;
    }
  | { type: 'load-failed'; requestId: number; reason: FolderBrowserFailure };

export const INITIAL_FOLDER_BROWSER_LISTING: FolderBrowserListingState<never> =
  { status: 'loading', requestId: 0 };

export const folderBrowserListingReducer = <Item>(
  state: FolderBrowserListingState<Item>,
  action: FolderBrowserListingAction<Item>,
): FolderBrowserListingState<Item> => {
  if (action.type === 'load-started') {
    return { status: 'loading', requestId: action.requestId };
  }

  // Older answers, and a page asked for under an older folder, are stale.
  if (action.requestId < state.requestId) {
    return state;
  }

  switch (action.type) {
    case 'load-more-started':
      return state.status === 'ready' && state.nextToken !== undefined
        ? {
            ...state,
            isLoadingMore: true,
            pageFailure: undefined,
            requestId: action.requestId,
          }
        : state;
    case 'page-loaded':
      return {
        status: 'ready',
        requestId: action.requestId,
        entries:
          state.status === 'ready' && state.isLoadingMore
            ? [...state.entries, ...action.entries]
            : action.entries,
        nextToken: action.nextToken,
        isLoadingMore: false,
      };
    case 'load-failed':
      return state.status === 'ready' && state.isLoadingMore
        ? {
            ...state,
            isLoadingMore: false,
            pageFailure: action.reason,
            requestId: action.requestId,
          }
        : {
            status: 'failed',
            requestId: action.requestId,
            reason: action.reason,
          };
  }
};

export type FolderBrowserListedEntry<Item> = {
  entry: FolderBrowserEntry<Item>;
  /** Shown for context but not pressable (an item in a folder picker). */
  isDisabled: boolean;
};

/** The rows a mode shows, in listing order. */
export const selectFolderBrowserListedEntries = <Item>(
  entries: readonly FolderBrowserEntry<Item>[],
  mode: FolderBrowserListingMode<Item>,
): FolderBrowserListedEntry<Item>[] => {
  return entries.flatMap((entry): FolderBrowserListedEntry<Item>[] => {
    if (entry.kind === 'folder' || mode.kind === 'browse') {
      return [{ entry, isDisabled: false }];
    }

    if (mode.kind === 'pick-item') {
      return mode.isListed(entry.item) ? [{ entry, isDisabled: false }] : [];
    }

    return mode.showItems === 'dimmed' ? [{ entry, isDisabled: true }] : [];
  });
};

export type FolderBrowserListingView<Item> =
  | { kind: 'loading' }
  | { kind: 'failed'; reason: FolderBrowserFailure }
  | { kind: 'empty' }
  | {
      kind: 'entries';
      rows: FolderBrowserListedEntry<Item>[];
      /** What sits under the last row while the folder pages. */
      pageStatus: 'complete' | 'has-more' | 'loading-more' | 'page-failed';
      pageFailure?: FolderBrowserFailure;
    };

const getPageStatus = (
  state: Extract<FolderBrowserListingState<unknown>, { status: 'ready' }>,
) => {
  if (state.isLoadingMore) {
    return 'loading-more';
  }

  if (state.pageFailure) {
    return 'page-failed';
  }

  return state.nextToken === undefined ? 'complete' : 'has-more';
};

/**
 * What the list area shows. A folder is empty only once every page is in and
 * none of its rows is listed in this mode; until then, a page with no listed
 * rows (a page of files in a folder picker) shows the rows so far and pages on.
 */
export const getFolderBrowserListingView = <Item>(
  state: FolderBrowserListingState<Item>,
  mode: FolderBrowserListingMode<Item>,
): FolderBrowserListingView<Item> => {
  if (state.status !== 'ready') {
    return state.status === 'loading'
      ? { kind: 'loading' }
      : { kind: 'failed', reason: state.reason };
  }

  const rows = selectFolderBrowserListedEntries(state.entries, mode);
  const pageStatus = getPageStatus(state);

  if (rows.length === 0 && pageStatus === 'complete') {
    return { kind: 'empty' };
  }

  return { kind: 'entries', pageFailure: state.pageFailure, pageStatus, rows };
};

/**
 * Whether to ask for the next page without waiting for the user to scroll:
 * more pages remain and nothing listed yet fills the view.
 */
export const shouldAutoLoadMoreFolderBrowserListing = <Item>(
  state: FolderBrowserListingState<Item>,
  mode: FolderBrowserListingMode<Item>,
): boolean => {
  const view = getFolderBrowserListingView(state, mode);

  return (
    view.kind === 'entries' &&
    view.pageStatus === 'has-more' &&
    view.rows.length === 0
  );
};

export type FolderBrowserListingRequest = {
  requestId: number;
  signal: AbortSignal;
};

/**
 * Hands out request ids and abort signals. Starting a request aborts the one
 * before it, so leaving a folder cancels its listing; `cancel` aborts the
 * latest (on unmount).
 */
export const createFolderBrowserListingRequests = () => {
  let latestId = 0;
  let latestController: AbortController | null = null;

  return {
    begin(): FolderBrowserListingRequest {
      latestController?.abort();
      latestController = new AbortController();
      latestId += 1;

      return { requestId: latestId, signal: latestController.signal };
    },
    cancel() {
      latestController?.abort();
      latestController = null;
    },
    isLatest(requestId: number) {
      return requestId === latestId;
    },
  };
};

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
