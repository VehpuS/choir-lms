import {
  keepSheetMusicOffline,
  removeSheetMusicOffline,
} from '../../offline/offline-actions';
import type {
  LibrarySheetMusicNote,
  LibrarySheetMusicRequest,
} from './library-sheet-music-requests';

type OfflineRequest = Extract<
  LibrarySheetMusicRequest,
  { kind: 'keep-offline' | 'remove-offline' }
>;

const notKept = (message: string): LibrarySheetMusicNote => ({
  message,
  title: 'Not kept offline',
});

/** Runs a saved score's `Keep offline` or `Remove from offline`; a failure says why. */
export const runSheetMusicOfflineRequest = async (
  { kind, onNote, sheetMusic }: OfflineRequest,
  accessToken: string | undefined,
  actions = { keep: keepSheetMusicOffline, remove: removeSheetMusicOffline },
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
  } catch {
    onNote?.(notKept(`${label} could not be downloaded. Try again.`));
  }
};
