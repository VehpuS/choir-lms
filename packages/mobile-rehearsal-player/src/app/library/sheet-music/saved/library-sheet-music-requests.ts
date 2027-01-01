import type {
  LibrarySheetMusic,
  SheetMusicSource,
} from '@org/audio-library-models';

/** What the library says once a request is done, and the folder it offers to open. */
export type LibrarySheetMusicNote = {
  action?: { folderId: string; label: string };
  message: string;
  title: string;
};

export type AddToTracksRequest = {
  kind: 'add-to-tracks';
  onNote?: (note: LibrarySheetMusicNote) => void;
  /** The file, with the name, parts and layout each track's link starts with. */
  source: SheetMusicSource;
};

export type LibrarySheetMusicRequest =
  | AddToTracksRequest
  | {
      kind: 'add';
      /** Where the score is filed; the top of the library without one. */
      folderId?: string;
      folderName: string;
      onNote?: (note: LibrarySheetMusicNote) => void;
    }
  | {
      kind: 'copy';
      onNote?: (note: LibrarySheetMusicNote) => void;
      /** The track or composite that keeps its own link. */
      ownerName: string;
      source: SheetMusicSource;
    }
  | {
      kind: 'keep-offline' | 'remove-offline';
      /** Only a keep that did not work has something to say. */
      onNote?: (note: LibrarySheetMusicNote) => void;
      sheetMusic: LibrarySheetMusic;
    };

type Listener = (request: LibrarySheetMusicRequest) => void;

// The Sheet music view, Files and a track's `Sheet music` sheet ask to save a
// score or keep it offline; the host, mounted once with the library and the
// Drive session, does it and opens the sheets for it.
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
