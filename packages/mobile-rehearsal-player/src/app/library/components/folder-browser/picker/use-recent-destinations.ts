import { useCallback, useEffect, useRef, useState } from 'react';

import type { FolderBrowserLocation } from '../model/navigation';
import {
  persistRecentDestinations,
  pruneRecentDestinations,
  rememberRecentDestination,
  restoreRecentDestinations,
  type RecentDestination,
  type RecentDestinationPurpose,
  type RecentDestinationsStorage,
} from '../model/recent-destinations-store';

export type UseRecentDestinationsOptions = {
  /** Answers whether a remembered folder still exists; the library knows, Drive does not. */
  folderExists?: (folderId: string) => boolean;
  /** No purpose: nothing is remembered or offered. */
  purpose: RecentDestinationPurpose | undefined;
  /** Device storage by default; specs pass an in-memory store. */
  storage?: RecentDestinationsStorage;
};

const NO_DESTINATIONS: RecentDestination[] = [];

/**
 * A picker's recent destinations (design Decision 6): restored once when the
 * picker opens, with folders that no longer exist dropped (and the pruned list
 * saved), and a chosen folder recorded first.
 */
export const useRecentDestinations = ({
  folderExists,
  purpose,
  storage,
}: UseRecentDestinationsOptions) => {
  const [destinations, setDestinations] =
    useState<RecentDestination[]>(NO_DESTINATIONS);
  const [isLoaded, setIsLoaded] = useState(purpose === undefined);
  // Read once at restore time, so a rebuilt predicate does not restore again.
  const exists = useRef(folderExists);
  exists.current = folderExists;

  useEffect(() => {
    if (!purpose) {
      return undefined;
    }

    let isCurrent = true;

    void restoreRecentDestinations(purpose, storage).then((restored) => {
      if (!isCurrent) {
        return;
      }

      const check = exists.current;
      const kept = check ? pruneRecentDestinations(restored, check) : restored;

      if (kept.length !== restored.length) {
        void persistRecentDestinations(purpose, kept, storage);
      }

      setDestinations(kept);
      setIsLoaded(true);
    });

    return () => {
      isCurrent = false;
    };
  }, [purpose, storage]);

  const remember = useCallback(
    async (path: readonly FolderBrowserLocation[]) => {
      const [first, ...rest] = path;

      if (!purpose || !first) {
        return;
      }

      setDestinations(
        await rememberRecentDestination(
          purpose,
          { path: [first, ...rest] },
          storage,
        ),
      );
    },
    [purpose, storage],
  );

  return { destinations, isLoaded, remember };
};
