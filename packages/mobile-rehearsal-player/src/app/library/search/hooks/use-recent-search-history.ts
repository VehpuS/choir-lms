import { useCallback, useEffect, useState } from 'react';

import { recordRecentSearchTerm } from '../utils/search-history';
import {
  persistRecentSearchHistory,
  restoreRecentSearchHistory,
  type SearchHistoryStorage,
} from '../utils/search-history-storage';

type UseRecentSearchHistoryOptions = {
  /** Device storage by default; specs pass an in-memory store. */
  storage?: SearchHistoryStorage;
  storageKey: string;
};

export const useRecentSearchHistory = ({
  storage,
  storageKey,
}: UseRecentSearchHistoryOptions) => {
  const [recentSearchTerms, setRecentSearchTerms] = useState<string[]>([]);
  const [hasLoadedRecentSearchTerms, setHasLoadedRecentSearchTerms] =
    useState(false);

  useEffect(() => {
    let isDisposed = false;

    void restoreRecentSearchHistory(storageKey, storage)
      .then((restoredRecentSearchTerms) => {
        if (isDisposed) {
          return;
        }

        setRecentSearchTerms(restoredRecentSearchTerms);
      })
      .finally(() => {
        if (isDisposed) {
          return;
        }

        setHasLoadedRecentSearchTerms(true);
      });

    return () => {
      isDisposed = true;
    };
  }, [storage, storageKey]);

  useEffect(() => {
    if (!hasLoadedRecentSearchTerms) {
      return;
    }

    void persistRecentSearchHistory(storageKey, recentSearchTerms, storage);
  }, [hasLoadedRecentSearchTerms, recentSearchTerms, storage, storageKey]);

  const recordSearchTerm = useCallback((query: string) => {
    setRecentSearchTerms((currentSearchTerms) => {
      return recordRecentSearchTerm(currentSearchTerms, query);
    });
  }, []);

  return {
    recentSearchTerms,
    recordSearchTerm,
  };
};
