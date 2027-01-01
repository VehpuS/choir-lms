import type { LibrarySheetMusic } from '@org/audio-library-models';
import {
  AsyncStoragePracticeRepository,
  listStoredSheetMusic,
  placeSheetMusicInFolder,
  updateStoredSheetMusic,
} from '@org/audio-library-runtime';
import { useEffect, useSyncExternalStore } from 'react';

import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID } from '../../storage/local-library-storage';
import {
  createSavedSheetMusicStore,
  type SavedSheetMusicStore,
} from './saved-sheet-music-store';

/** Files a new score in the chosen folder; without one the tree sync puts it at the top. */
const placeSheetMusic = async (
  sheetMusic: LibrarySheetMusic,
  folderId?: string,
) => {
  if (folderId !== undefined) {
    await placeSheetMusicInFolder(
      new AsyncStoragePracticeRepository(),
      LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
      sheetMusic,
      folderId,
    );
  }
};

let instance: SavedSheetMusicStore | null = null;
let hasRequestedFirstRead = false;

/** The app's one store of saved sheet music, over the local library. */
export const getSavedSheetMusicStore = (): SavedSheetMusicStore => {
  instance ??= createSavedSheetMusicStore({
    storage: {
      list: () => listStoredSheetMusic(LOCAL_REHEARSAL_LIBRARY_OWNER_ID),
      update: (change) =>
        updateStoredSheetMusic(LOCAL_REHEARSAL_LIBRARY_OWNER_ID, change),
      remove: (sheetMusicId) =>
        new AsyncStoragePracticeRepository().deleteSheetMusic(
          LOCAL_REHEARSAL_LIBRARY_OWNER_ID,
          sheetMusicId,
        ),
    },
    place: placeSheetMusic,
  });

  return instance;
};

/** Saved sheet music as of the last change; reads storage once on first use. */
export const getSavedSheetMusicSnapshot = (): readonly LibrarySheetMusic[] => {
  const store = getSavedSheetMusicStore();

  if (!hasRequestedFirstRead) {
    hasRequestedFirstRead = true;
    void store.refresh().catch(() => undefined);
  }

  return store.getSnapshot();
};

export const useSavedSheetMusic = (): readonly LibrarySheetMusic[] => {
  const store = getSavedSheetMusicStore();

  useEffect(() => {
    getSavedSheetMusicSnapshot();
  }, []);

  return useSyncExternalStore(store.subscribe, store.getSnapshot);
};
