import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  getFolderBrowserListingView,
  shouldAutoLoadMoreFolderBrowserListing,
} from './model/listing-state';
import {
  buildFolderBrowserBreadcrumbs,
  canGoBackInFolderBrowser,
  createFolderBrowserNavigation,
  folderBrowserNavigationReducer,
  getCurrentFolderBrowserLocation,
  type FolderBrowserLocation,
  type FolderBrowserNavigation,
  type FolderBrowserNavigationAction,
} from './model/navigation';
import type {
  FolderBrowserEntry,
  FolderBrowserListingMode,
  FolderBrowserSource,
} from './model/types';
import {
  useFolderBrowserListing,
  type FolderBrowserListingLoad,
} from './use-folder-browser-listing';

/** Search inside the folder shown (and its subfolders), or everywhere. */
export type FolderBrowserSearchScope = 'everywhere' | 'folder';

export type UseFolderBrowserOptions<Item> = {
  /** A path from a root to open at (a remembered folder); the first root when absent. */
  initialPath?: readonly FolderBrowserLocation[];
  mode: FolderBrowserListingMode<Item>;
  /** Pass with `onNavigationChange` to hold the location yourself. */
  navigation?: FolderBrowserNavigation;
  onNavigationChange?: (navigation: FolderBrowserNavigation) => void;
  /** Memoize it: a new source lists the shown folder again. */
  source: FolderBrowserSource<Item>;
};

// A number per source object, so a rebuilt source (a changed tree) relists.
const sourceIds = new WeakMap<object, number>();
let nextSourceId = 0;

const getSourceId = (source: object) => {
  const known = sourceIds.get(source);

  if (known !== undefined) {
    return known;
  }

  nextSourceId += 1;
  sourceIds.set(source, nextSourceId);

  return nextSourceId;
};

const createInitialNavigation = <Item>(
  options: UseFolderBrowserOptions<Item>,
): FolderBrowserNavigation => {
  const start = createFolderBrowserNavigation(options.source.roots[0]);

  return options.initialPath
    ? folderBrowserNavigationReducer(start, {
        path: options.initialPath,
        type: 'open-at',
      })
    : start;
};

/**
 * The state of one folder browser (design Decisions 1–3): where it is, the
 * listing of that folder or of a search, and the actions its chrome calls.
 * Moving to another folder clears the search; a search follows the folder
 * shown until it is widened to everywhere.
 */
export const useFolderBrowser = <Item>(
  options: UseFolderBrowserOptions<Item>,
) => {
  const { mode, source } = options;
  const [ownNavigation, setOwnNavigation] = useState(() =>
    createInitialNavigation(options),
  );
  const navigation = options.navigation ?? ownNavigation;
  const location = getCurrentFolderBrowserLocation(navigation);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<FolderBrowserSearchScope>('folder');
  const [attempt, setAttempt] = useState(0);
  const latest = useRef({ navigation, options });
  latest.current = { navigation, options };
  const sourceId = getSourceId(source);
  const trimmedQuery = query.trim();
  const isSearching = trimmedQuery !== '' && source.search !== undefined;

  const navigate = useCallback((action: FolderBrowserNavigationAction) => {
    const current = latest.current;
    const next = folderBrowserNavigationReducer(current.navigation, action);

    if (next === current.navigation) {
      return;
    }

    setQuery('');
    setScope('folder');

    if (current.options.navigation === undefined) {
      setOwnNavigation(next);
    }

    current.options.onNavigationChange?.(next);
  }, []);

  const loadFolder: FolderBrowserListingLoad<Item> = (page) =>
    source.list(location, page);
  const folderListing = useFolderBrowserListing({
    classifyFailure: source.classifyFailure,
    load: isSearching ? null : loadFolder,
    requestKey: `${sourceId}:${location.rootId}:${location.id}:${attempt}`,
  });

  const loadSearch: FolderBrowserListingLoad<Item> | null =
    isSearching && source.search
      ? ({ onProgress, signal }) =>
          source.search?.(
            trimmedQuery,
            scope === 'everywhere' ? 'everywhere' : location,
            signal,
            onProgress,
          ) ?? Promise.resolve({ entries: [] })
      : null;
  const searchListing = useFolderBrowserListing({
    classifyFailure: source.classifyFailure,
    load: loadSearch,
    requestKey: `${sourceId}:${trimmedQuery}:${scope}:${location.id}:${attempt}`,
  });

  const active = isSearching ? searchListing : folderListing;
  const view = getFolderBrowserListingView(active.state, mode);
  const shouldLoadMore = shouldAutoLoadMoreFolderBrowserListing(
    active.state,
    mode,
  );
  const { loadMore } = active;

  // A page with nothing listed in this mode (files in a folder picker) asks
  // for the next one without waiting for a scroll.
  useEffect(() => {
    if (shouldLoadMore) {
      loadMore();
    }
  }, [loadMore, shouldLoadMore]);

  const breadcrumbs = useMemo(
    () =>
      buildFolderBrowserBreadcrumbs(navigation, (index) =>
        navigate({ index, type: 'jump-to' }),
      ),
    [navigate, navigation],
  );

  /** Opens a folder row, or a folder found by search at its own path. */
  const openFolder = useCallback(
    async (entry: Extract<FolderBrowserEntry<Item>, { kind: 'folder' }>) => {
      const folder = { id: entry.id, name: entry.name };

      if (!isSearching) {
        navigate({ folder, type: 'open' });
        return;
      }

      const path = await source.pathTo(entry.id);

      navigate(
        path.length > 0 ? { path, type: 'open-at' } : { folder, type: 'open' },
      );
    },
    [isSearching, navigate, source],
  );

  return {
    breadcrumbs,
    canGoBack: canGoBackInFolderBrowser(navigation),
    goBack: useCallback(() => navigate({ type: 'go-back' }), [navigate]),
    isSearchIncomplete: isSearching && searchListing.isIncomplete,
    isSearching,
    listing: view,
    loadMore,
    location,
    navigation,
    openAt: useCallback(
      (path: readonly FolderBrowserLocation[]) =>
        navigate({ path, type: 'open-at' }),
      [navigate],
    ),
    openFolder,
    query,
    retry: useCallback(() => setAttempt((count) => count + 1), []),
    scope,
    setQuery,
    setScope,
    switchRoot: useCallback(
      (root: FolderBrowserLocation) => navigate({ root, type: 'switch-root' }),
      [navigate],
    ),
  };
};

export type FolderBrowserState<Item> = ReturnType<
  typeof useFolderBrowser<Item>
>;
