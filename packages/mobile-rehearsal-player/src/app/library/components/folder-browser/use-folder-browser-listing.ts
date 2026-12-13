import { useCallback, useEffect, useReducer, useRef, useState } from 'react';

import {
  createFolderBrowserListingRequests,
  folderBrowserListingReducer,
  INITIAL_FOLDER_BROWSER_LISTING,
  type FolderBrowserListingState,
} from './model/listing-state';
import type { FolderBrowserEntry, FolderBrowserFailure } from './model/types';

export type FolderBrowserListingLoad<Item> = (page: {
  onProgress: (entries: FolderBrowserEntry<Item>[]) => void;
  signal: AbortSignal;
  token?: string;
}) => Promise<{
  entries: FolderBrowserEntry<Item>[];
  isIncomplete?: boolean;
  nextToken?: string;
}>;

/**
 * Runs one listing (a folder or a search) through the listing reducer: it
 * starts again whenever `requestKey` changes, aborts the request it replaces,
 * streams progress, pages on `loadMore`, and aborts on unmount. With no
 * `load` (no search query) it starts nothing.
 */
export const useFolderBrowserListing = <Item>(options: {
  classifyFailure: (error: unknown) => FolderBrowserFailure;
  load: FolderBrowserListingLoad<Item> | null;
  requestKey: string;
}) => {
  const [state, dispatch] = useReducer(
    folderBrowserListingReducer<Item>,
    INITIAL_FOLDER_BROWSER_LISTING as FolderBrowserListingState<Item>,
  );
  const [isIncomplete, setIsIncomplete] = useState(false);
  const requests = useRef(createFolderBrowserListingRequests()).current;
  // The latest callbacks, read when a request starts so only the key restarts it.
  const latest = useRef(options);
  latest.current = options;
  const isActive = options.load !== null;

  const run = useCallback(
    (token: string | undefined) => {
      const load = latest.current.load;

      if (!load) {
        return;
      }

      const { requestId, signal } = requests.begin();

      dispatch(
        token === undefined
          ? { requestId, type: 'load-started' }
          : { requestId, type: 'load-more-started' },
      );
      load({
        onProgress: (entries) =>
          dispatch({ entries, requestId, type: 'page-progress' }),
        signal,
        token,
      }).then(
        (page) => {
          if (token === undefined) {
            setIsIncomplete(page.isIncomplete ?? false);
          }

          dispatch({
            entries: page.entries,
            nextToken: page.nextToken,
            requestId,
            type: 'page-loaded',
          });
        },
        (error: unknown) => {
          if (!signal.aborted) {
            dispatch({
              reason: latest.current.classifyFailure(error),
              requestId,
              type: 'load-failed',
            });
          }
        },
      );
    },
    [requests],
  );

  useEffect(() => {
    if (!isActive) {
      return undefined;
    }

    run(undefined);

    return () => requests.cancel();
  }, [isActive, options.requestKey, requests, run]);

  const loadMore = useCallback(() => {
    if (state.status === 'ready' && state.nextToken && !state.isLoadingMore) {
      run(state.nextToken);
    }
  }, [run, state]);

  return { isIncomplete, loadMore, state };
};
