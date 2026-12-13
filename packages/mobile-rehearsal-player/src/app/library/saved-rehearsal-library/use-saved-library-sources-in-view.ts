import type { DriveAuthorizationState } from '@org/google-drive';
import { useMemo } from 'react';

import type { useDriveLibrary } from '../drive/hooks/use-drive-library';
import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';
import { canPlayStoredCopies } from '../offline/stored-playback-support';
import {
  offlineStateStore,
  useOfflineRevision,
} from '../offline/offline-state';
import { resolveSavedRehearsalLibrarySources } from './view-model';

// The saved tracks, each resolved against the Drive rows now on screen so a
// saved track keeps its live availability while the session is valid.
export const useSavedLibrarySourcesInView = (options: {
  authState: DriveAuthorizationState;
  driveLibrary: ReturnType<typeof useDriveLibrary>;
  savedSources: DriveLibrarySource[];
}) => {
  const { authState, driveLibrary, savedSources } = options;
  const { browseSnapshot, searchSnapshot } = driveLibrary;
  // Re-resolve when a file is stored or removed.
  const offlineRevision = useOfflineRevision();
  const visibleSources = useMemo(() => {
    return [
      ...browseSnapshot.playableSources,
      ...browseSnapshot.unavailableSources,
      ...searchSnapshot.playableSources,
      ...searchSnapshot.unavailableSources,
    ];
  }, [
    browseSnapshot.playableSources,
    browseSnapshot.unavailableSources,
    searchSnapshot.playableSources,
    searchSnapshot.unavailableSources,
  ]);

  return useMemo(() => {
    return resolveSavedRehearsalLibrarySources({
      authState,
      hasStoredCopy: (source) => {
        return (
          canPlayStoredCopies &&
          offlineStateStore.getState(source.driveFileId) !== 'none'
        );
      },
      savedSources,
      visibleSources,
    });
    // `offlineRevision` is read through the store inside `hasStoredCopy`.
  }, [authState, offlineRevision, savedSources, visibleSources]);
};
