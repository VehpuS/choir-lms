import {
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
  createDrivePathResolutionCache,
  type DriveAuthorizationState,
  type DriveBrowseLocation,
  type DriveBrowseSnapshot,
  type DriveFolder,
} from '@org/google-drive';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isDriveAuthorizationFailure } from '../../../auth/google-drive/utils/authorization';
import { logDebug } from '../../../components/debug-log/debug-log-instance';
import {
  createFolderBrowserNavigation,
  folderBrowserNavigationReducer,
  type FolderBrowserNavigation,
  type FolderBrowserNavigationAction,
} from '../../components/folder-browser/model/navigation';
import {
  getDriveFolderOpenAction,
  toDriveBrowserLocation,
  toDriveNavigationStack,
} from '../drive-browser-location';
import { getBrowseFolderPath } from '../utils/drive-basket-model';
import {
  createDriveBrowseCache,
  createEmptyDriveBrowseSnapshot,
  resolveVisibleDriveBrowse,
} from '../utils/drive-browse-cache';
import { loadDriveDiscovery } from '../utils/drive-discovery-load';
import { createDriveDiscoveryRequest } from '../utils/drive-discovery-request';
import { startDriveListLog } from '../utils/drive-list-debug-log';
import {
  createSuspendedDriveSearch,
  resolveRestoredSearchToSkip,
  type SuspendedDriveSearch,
} from '../utils/drive-search-restore';
import {
  EMPTY_DRIVE_SEARCH_SNAPSHOT,
  useDriveLibrarySearch,
} from './use-drive-library-search';
import { useDriveLibrarySelection } from './use-drive-library-selection';

const createRootLocation = (rootKind: DriveBrowseLocation['rootKind']) => {
  return {
    ...(rootKind === 'my-drive'
      ? MY_DRIVE_ROOT_LOCATION
      : SHARED_FOLDERS_ROOT_LOCATION),
  } satisfies DriveBrowseLocation;
};

const DEFAULT_LIBRARY_ERROR = 'Drive library could not be loaded.';

export const useDriveLibrary = (
  authState: DriveAuthorizationState,
  onAuthorizationExpired?: () => void,
  onAuthorizationRequired?: () => Promise<void> | void,
) => {
  // The folder browser's navigation model (task 4.7); the Drive calls, the
  // basket and the breadcrumb read it as Drive locations.
  const [navigation, setNavigation] = useState<FolderBrowserNavigation>(() =>
    createFolderBrowserNavigation(
      toDriveBrowserLocation(createRootLocation('my-drive')),
    ),
  );
  const navigationStack = useMemo(
    () => toDriveNavigationStack(navigation),
    [navigation],
  );
  const navigate = useCallback((action: FolderBrowserNavigationAction) => {
    setNavigation((current) => folderBrowserNavigationReducer(current, action));
  }, []);
  const [loadedBrowseSnapshot, setLoadedBrowseSnapshot] =
    useState<DriveBrowseSnapshot>(() => {
      return createEmptyDriveBrowseSnapshot(createRootLocation('my-drive'));
    });
  // Session-only memory of listed folders and resolved ancestor names, so going
  // back or re-entering a folder shows its rows at once and refreshes behind.
  const browseCacheRef = useRef(createDriveBrowseCache());
  const pathCacheRef = useRef(createDrivePathResolutionCache());
  const [isLoading, setIsLoading] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [refreshCount, setRefreshCount] = useState(0);
  const [searchReturnNavigationStack, setSearchReturnNavigationStack] =
    useState<FolderBrowserNavigation | null>(null);
  // The search left behind by opening a folder, and the query whose restored,
  // finished results the next discovery run must not replace (task 8.21).
  const suspendedSearchRef = useRef<SuspendedDriveSearch | null>(null);
  const skipRestoredSearchRef = useRef<string | null>(null);

  const currentLocation =
    navigationStack[navigationStack.length - 1] ??
    createRootLocation('my-drive');

  const { isAwaitingLocation, snapshot: browseSnapshot } =
    resolveVisibleDriveBrowse({
      cache: browseCacheRef.current,
      currentLocation,
      loadedSnapshot: loadedBrowseSnapshot,
    });

  const clearIssue = useCallback(() => {
    setIssue(null);
  }, []);

  const {
    activeSearchQuery,
    clearSearch,
    commitSearchQuery,
    deactivateSearch,
    recentSearchTerms,
    replaceSearchSnapshot,
    restoreSearch,
    searchQuery,
    searchSnapshot,
    setSearchQuery,
    submitSearch,
    submitSearchQuery,
    suspendSearch,
  } = useDriveLibrarySearch({
    authState,
    onAuthorizationRequired,
    onClearIssue: clearIssue,
    onSearchRequested: () => {
      // Loading starts in the same commit as the new query. Waiting for the
      // discovery effect leaves one render with the query set, nothing loading
      // and no results, which flashes the `No search results` card (Decision 13).
      setIsLoading(true);
      setRefreshCount((currentValue) => currentValue + 1);
    },
  });
  const isAwaitingBrowse =
    isAwaitingLocation &&
    activeSearchQuery === null &&
    issue === null &&
    authState.status === 'authorized';

  const searchSelection = useDriveLibrarySelection({
    activeSearchQuery,
    browseSnapshot,
    currentLocation,
    isAwaitingLocation,
    isLoading,
    issue,
    navigationStack,
    searchQuery,
    searchResults: searchSnapshot.results,
  });

  useEffect(() => {
    const accessToken = authState.accessToken;

    if (authState.status !== 'authorized' || !accessToken) {
      // The restored results are cleared just below, so there is nothing left
      // to protect from a re-run.
      skipRestoredSearchRef.current = null;
      browseCacheRef.current.clear();
      pathCacheRef.current.clear();
      setLoadedBrowseSnapshot(createEmptyDriveBrowseSnapshot(currentLocation));
      replaceSearchSnapshot(EMPTY_DRIVE_SEARCH_SNAPSHOT);
      setIssue(null);
      setIsLoading(false);
      return;
    }

    if (
      activeSearchQuery !== null &&
      skipRestoredSearchRef.current === activeSearchQuery
    ) {
      skipRestoredSearchRef.current = null;
      setIsLoading(false);
      setIssue(null);
      return;
    }

    const request = createDriveDiscoveryRequest();
    const listLog = startDriveListLog(
      {
        depth: navigationStack.length,
        mode: activeSearchQuery === null ? 'browse' : 'search',
        root: currentLocation.rootKind,
      },
      {
        now: () => globalThis.performance?.now?.() ?? Date.now(),
        record: logDebug,
      },
    );

    setIsLoading(true);
    setIssue(null);

    void loadDriveDiscovery({
      accessToken,
      activeSearchQuery,
      browseCache: browseCacheRef.current,
      browsePath: getBrowseFolderPath(navigationStack),
      currentLocation,
      onBrowseSnapshot: setLoadedBrowseSnapshot,
      onSearchSnapshot: replaceSearchSnapshot,
      pathCache: pathCacheRef.current,
      request,
    })
      .then(() => {
        if (request.shouldApplyResult()) {
          listLog.finished();
        } else {
          listLog.cancelled();
        }
      })
      .catch((error: unknown) => {
        if (!request.shouldApplyResult()) {
          listLog.cancelled();
          return;
        }

        if (error instanceof Error && error.name === 'AbortError') {
          listLog.cancelled();
          return;
        }

        const sessionRefused = isDriveAuthorizationFailure(error);

        listLog.failed(error, sessionRefused);

        if (sessionRefused) {
          onAuthorizationExpired?.();
          setIssue(null);
          return;
        }

        setIssue(
          error instanceof Error ? error.message : DEFAULT_LIBRARY_ERROR,
        );
      })
      .finally(() => {
        if (!request.shouldApplyResult()) {
          return;
        }

        setIsLoading(false);
      });

    return () => {
      request.dispose();
    };
  }, [
    activeSearchQuery,
    authState.accessToken,
    authState.status,
    currentLocation.id,
    currentLocation.kind,
    currentLocation.rootKind,
    onAuthorizationExpired,
    replaceSearchSnapshot,
    refreshCount,
  ]);

  return {
    activeSearchQuery,
    browseSnapshot,
    canReturnToSearchResults: searchReturnNavigationStack !== null,
    clearSearch() {
      setSearchReturnNavigationStack(null);
      clearSearch();
    },
    commitSearchQuery,
    currentLocation,
    deactivateSearch() {
      setSearchReturnNavigationStack(null);
      deactivateSearch();
    },
    goToLocation(index: number) {
      if (activeSearchQuery !== null) {
        deactivateSearch();
      }

      navigate({ index, type: 'jump-to' });
    },
    // Navigating flips this in the same render, before the effect starts the
    // request, so Add never paints a "nothing here" state for a new location.
    isLoading: isLoading || isAwaitingBrowse,
    issue,
    navigationStack,
    openFolder(folder: DriveFolder) {
      if (activeSearchQuery !== null) {
        suspendedSearchRef.current = createSuspendedDriveSearch({
          hasIssue: issue !== null,
          isLoading,
          query: activeSearchQuery,
        });
        setSearchReturnNavigationStack(navigation);
        suspendSearch();
      }

      navigate(getDriveFolderOpenAction(folder));
    },
    playableSources:
      activeSearchQuery === null
        ? browseSnapshot.playableSources
        : searchSnapshot.playableSources,
    refresh() {
      if (authState.status === 'expired') {
        setIssue(null);
        void onAuthorizationRequired?.();
        return;
      }

      if (authState.status !== 'authorized' || !authState.accessToken) {
        return;
      }

      setRefreshCount((currentValue) => currentValue + 1);
    },
    recentSearchTerms,
    returnToSearchResults() {
      if (searchReturnNavigationStack === null) {
        return;
      }

      skipRestoredSearchRef.current = resolveRestoredSearchToSkip(
        suspendedSearchRef.current,
        searchSnapshot.query || null,
      );
      suspendedSearchRef.current = null;
      setNavigation(searchReturnNavigationStack);
      setSearchReturnNavigationStack(null);
      restoreSearch();
    },
    searchQuery,
    searchResults: searchSnapshot.results,
    searchSelection,
    searchSnapshot,
    selectRoot(rootKind: DriveBrowseLocation['rootKind']) {
      const root = toDriveBrowserLocation(createRootLocation(rootKind));

      setSearchReturnNavigationStack(null);
      deactivateSearch();
      navigate({ root, type: 'switch-root' });
    },
    setSearchQuery(value: string) {
      setSearchReturnNavigationStack(null);
      setSearchQuery(value);
    },
    submitSearch() {
      setSearchReturnNavigationStack(null);
      submitSearch();
    },
    submitSearchQuery(query: string) {
      setSearchReturnNavigationStack(null);
      submitSearchQuery(query);
    },
    unavailableSources:
      activeSearchQuery === null
        ? browseSnapshot.unavailableSources
        : searchSnapshot.unavailableSources,
  };
};
