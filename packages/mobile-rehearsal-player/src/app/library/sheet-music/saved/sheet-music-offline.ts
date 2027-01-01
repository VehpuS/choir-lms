import {
  keepSheetMusicOffline,
  removeSheetMusicOffline,
} from '../../offline/offline-actions';
import { isSavedTrackDownloadAbortError } from '../../playback/utils/saved-track-blob-download';
import type {
  LibrarySheetMusicNote,
  LibrarySheetMusicRequest,
} from './library-sheet-music-requests';
import { getSavedSheetMusicStore } from './saved-sheet-music-store-instance';

type OfflineRequest = Extract<
  LibrarySheetMusicRequest,
  { kind: 'keep-offline' | 'remove-offline' }
>;

const notKept = (message: string): LibrarySheetMusicNote => ({
  message,
  title: 'Not kept offline',
});

const isInLibrary = (sheetMusicId: string): boolean =>
  getSavedSheetMusicStore()
    .getSnapshot()
    .some(({ id }) => id === sheetMusicId);

/** Runs a saved score's `Keep offline` or `Remove from offline`; a failure says why. */
export const runSheetMusicOfflineRequest = async (
  { kind, onNote, sheetMusic }: OfflineRequest,
  accessToken: string | undefined,
  actions = {
    isSaved: isInLibrary,
    keep: keepSheetMusicOffline,
    remove: removeSheetMusicOffline,
  },
): Promise<void> => {
  const { label } = sheetMusic.source;

  if (kind === 'remove-offline') {
    await actions.remove(sheetMusic.id);
    return;
  }

  if (!accessToken) {
    onNote?.(notKept('Reconnect Google Drive and try again.'));
    return;
  }

  try {
    if (!(await actions.keep(sheetMusic, accessToken))) {
      onNote?.(notKept(`This device has no room to keep ${label}.`));
    }
  } catch (error) {
    // Stopped by `Clear all`, which is what the user asked for.
    if (!isSavedTrackDownloadAbortError(error)) {
      onNote?.(notKept(`${label} could not be downloaded. Try again.`));
    }
  }

  // Removed while it downloaded: the library's own clean-up ran too early.
  if (!actions.isSaved(sheetMusic.id)) {
    await actions.remove(sheetMusic.id).catch(() => undefined);
  }
};
