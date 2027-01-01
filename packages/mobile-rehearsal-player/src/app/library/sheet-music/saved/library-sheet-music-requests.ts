import type { SheetMusicSource } from '@org/audio-library-models';

/** What the library says once a score is saved, and the folder it offers to open. */
export type LibrarySheetMusicSavedNote = {
  action?: { folderId: string; label: string };
  message: string;
  title: string;
};

export type LibrarySheetMusicRequest =
  | {
      kind: 'add';
      /** Where the score is filed; the top of the library without one. */
      folderId?: string;
      folderName: string;
      onSaved?: (note: LibrarySheetMusicSavedNote) => void;
    }
  | {
      kind: 'copy';
      onSaved?: (note: LibrarySheetMusicSavedNote) => void;
      /** The track or composite that keeps its own link. */
      ownerName: string;
      source: SheetMusicSource;
    };

type Listener = (request: LibrarySheetMusicRequest) => void;

// The Sheet music view, the Files create menu and a track's `Sheet music`
// sheet ask to save a score; the host, mounted once with the library and the
// Drive session, opens the sheets for it.
const listeners = new Set<Listener>();

export const requestLibrarySheetMusic = (request: LibrarySheetMusicRequest) => {
  listeners.forEach((listener) => {
    listener(request);
  });
};

export const subscribeToLibrarySheetMusicRequests = (listener: Listener) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};
