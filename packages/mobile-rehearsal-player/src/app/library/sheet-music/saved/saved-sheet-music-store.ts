import {
  changeLibrarySheetMusic,
  copySheetMusicToLibrary,
  createLibrarySheetMusic,
  findLibrarySheetMusicByLocation,
  replaceSourceLocationWithDrive,
  type LibrarySheetMusic,
  type SavedDriveFile,
  type SheetMusicAddition,
  type SheetMusicChange,
  type SheetMusicSource,
} from '@org/audio-library-models';

/** Where saved sheet music is kept: the runtime's `sheet-music` collection in production. */
export type SavedSheetMusicStorage = {
  list: () => Promise<LibrarySheetMusic[]>;
  update: (
    change: (saved: LibrarySheetMusic[]) => LibrarySheetMusic[],
  ) => Promise<LibrarySheetMusic[]>;
  /** Deletes one record with its links in Files and returns what is left. */
  remove: (sheetMusicId: string) => Promise<LibrarySheetMusic[]>;
};

export type SavedSheetMusicStoreOptions = {
  storage: SavedSheetMusicStorage;
  /**
   * Awaited after a new score is saved and before it is published, so its
   * folder is in place when listeners read it. A failure is ignored: the score
   * stays at the top of the library, where the tree sync puts it.
   */
  place: (sheetMusic: LibrarySheetMusic, folderId?: string) => Promise<void>;
};

/** `exists`: the library already has this file, under `saved`'s name. */
export type SaveSheetMusicResult =
  | { status: 'saved' | 'exists'; saved: LibrarySheetMusic }
  | { status: 'failed' };

export type SavedSheetMusicStore = {
  /** The saved scores as of the last change, readable synchronously. */
  getSnapshot: () => readonly LibrarySheetMusic[];
  /** False until the stored list was read, while the snapshot is empty. */
  hasLoaded: () => boolean;
  subscribe: (listener: () => void) => () => void;
  refresh: () => Promise<void>;
  add: (
    addition: SheetMusicAddition,
    folderId?: string,
  ) => Promise<SaveSheetMusicResult>;
  /** Saves a track's or composite's link as the library's own copy. */
  copy: (
    source: SheetMusicSource,
    folderId?: string,
  ) => Promise<SaveSheetMusicResult>;
  change: (sheetMusicId: string, change: SheetMusicChange) => Promise<boolean>;
  /** Points a saved link at the Drive copy made of its file. */
  replaceWithDrive: (
    sheetMusicId: string,
    file: SavedDriveFile,
  ) => Promise<boolean>;
  remove: (sheetMusicId: string) => Promise<void>;
};

export const createSavedSheetMusicStore = (
  options: SavedSheetMusicStoreOptions,
): SavedSheetMusicStore => {
  const { place, storage } = options;
  const listeners = new Set<() => void>();
  let snapshot: readonly LibrarySheetMusic[] = [];
  let isLoaded = false;

  const publish = (next: readonly LibrarySheetMusic[]) => {
    snapshot = next;
    isLoaded = true;
    listeners.forEach((listener) => listener());
  };

  /** The duplicate check runs on the stored list, so two quick adds save one record. */
  const save = async (
    created: LibrarySheetMusic | undefined,
    folderId?: string,
  ): Promise<SaveSheetMusicResult> => {
    if (!created) {
      return { status: 'failed' };
    }

    let existing: LibrarySheetMusic | undefined;
    const next = await storage.update((saved) => {
      existing = findLibrarySheetMusicByLocation(
        saved,
        created.source.location,
      );

      return existing ? saved : [...saved, created];
    });

    if (!existing) {
      await place(created, folderId).catch(() => undefined);
    }

    publish(next);

    return existing
      ? { status: 'exists', saved: existing }
      : { status: 'saved', saved: created };
  };

  const edit = async (
    sheetMusicId: string,
    change: (sheetMusic: LibrarySheetMusic) => LibrarySheetMusic,
  ): Promise<boolean> => {
    const next = await storage.update((saved) =>
      saved.map((entry) => (entry.id === sheetMusicId ? change(entry) : entry)),
    );

    publish(next);

    return next.some(({ id }) => id === sheetMusicId);
  };

  return {
    getSnapshot: () => snapshot,
    hasLoaded: () => isLoaded,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    refresh: async () => {
      publish(await storage.list());
    },
    add: (addition, folderId) =>
      save(createLibrarySheetMusic(addition), folderId),
    copy: (source, folderId) => save(copySheetMusicToLibrary(source), folderId),
    change: (sheetMusicId, change) =>
      edit(sheetMusicId, (entry) => changeLibrarySheetMusic(entry, change)),
    replaceWithDrive: (sheetMusicId, file) =>
      edit(sheetMusicId, (entry) => {
        const [source] = replaceSourceLocationWithDrive(
          [entry.source],
          entry.source.id,
          file,
        );

        return source ? { ...entry, source } : entry;
      }),
    remove: async (sheetMusicId) => {
      publish(await storage.remove(sheetMusicId));
    },
  };
};
