import {
  addCompositeRecordingStem,
  setCompositeLyricsStem,
  addCompositeSheetMusic,
  changeCompositeSheetMusic,
  removeCompositeSheetMusic,
  replaceCompositeSheetMusicWithDrive,
  createCompositeTrack,
  relinkCompositeStem,
  removeCompositeStem,
  renameComposite,
  deleteCompositeMixPreset,
  renameCompositeMixPreset,
  saveCompositeMixPreset,
  setCompositeDefaultMix,
  renameCompositeStem,
  setCompositeStemMine,
  setCompositeStemOffset,
  type CompositeDraft,
  type CompositeMix,
  type CompositeTrack,
  type RecordingStemSource,
  type RemoveCompositeStemResult,
  type SavedDriveFile,
  type SheetMusicAddition,
  type SheetMusicChange,
} from '@org/audio-library-models';

import { createCompositeEdit } from './composite-store-edit';
import {
  createCompositeMarkerMethods,
  type CompositeMarkerMethods,
} from './composite-marker-store';

/** Where composites are kept: the runtime's `composites` collection in production. */
export type CompositeStorage = {
  list: () => Promise<CompositeTrack[]>;
  update: (
    change: (composites: CompositeTrack[]) => CompositeTrack[],
  ) => Promise<CompositeTrack[]>;
  /**
   * Deletes one composite with what hangs off it (its loops) and returns the
   * composites left; without it, `remove` only filters the collection.
   */
  remove?: (compositeId: string) => Promise<CompositeTrack[]>;
};

export type CompositeStoreOptions = {
  storage: CompositeStorage;
  /**
   * Called after a composite is deleted, here or elsewhere (noticed on the
   * next `refresh`), to drop what was prepared for it.
   */
  onDeleted?: (compositeId: string) => void;
  /**
   * Awaited after a new composite is saved and before it is published, so
   * whatever files it (the Files folder) is in place when listeners read it.
   * A failure is ignored: the composite stays where the tree sync put it.
   */
  onCreated?: (
    composite: CompositeTrack,
    placement: { folderId?: string },
  ) => Promise<void>;
  /**
   * Awaited after an edit that can change the composite's length (removing,
   * moving or relinking a stem), with the composite before and after, and
   * before the change is published. A failure is ignored.
   */
  onStemsChanged?: (
    before: CompositeTrack,
    after: CompositeTrack,
  ) => Promise<void>;
};

export type CompositeStore = CompositeMarkerMethods & {
  /** The composites as of the last change, readable synchronously. */
  getSnapshot: () => readonly CompositeTrack[];
  subscribe: (listener: () => void) => () => void;
  refresh: () => Promise<void>;
  /** Null when the draft cannot make a composite (fewer than two distinct tracks). */
  create: (
    draft: CompositeDraft,
    options?: { folderId?: string; partPreferences?: readonly string[] },
  ) => Promise<CompositeTrack | null>;
  rename: (compositeId: string, name: string) => Promise<void>;
  /** Deletes the composite, its presets and its loops; the stems' tracks stay in the library. */
  remove: (compositeId: string) => Promise<void>;
  renameStem: (
    compositeId: string,
    stemId: string,
    name: string,
  ) => Promise<void>;
  setStemOffset: (
    compositeId: string,
    stemId: string,
    offsetMs: number,
  ) => Promise<void>;
  setStemMine: (
    compositeId: string,
    stemId: string,
    mine: boolean,
  ) => Promise<void>;
  relinkStem: (
    compositeId: string,
    stemId: string,
    trackId: string,
  ) => Promise<void>;
  /**
   * Adds a recording as the composite's last stem, lined up with the track it
   * was sung over and marked as the user's part. Resolves with the new stem's
   * id, or null when the recording does not fit (nothing is written).
   */
  addRecordingStem: (
    compositeId: string,
    recording: RecordingStemSource,
  ) => Promise<string | null>;
  /** Saves the mix as a named preset (same name replaces); optionally as the default. */
  saveMixPreset: (
    compositeId: string,
    options: { name: string; mix: CompositeMix; makeDefault?: boolean },
  ) => Promise<void>;
  setDefaultMix: (compositeId: string, mix: CompositeMix) => Promise<void>;
  /** A taken or empty name changes nothing. */
  renameMixPreset: (
    compositeId: string,
    presetId: string,
    name: string,
  ) => Promise<void>;
  deleteMixPreset: (compositeId: string, presetId: string) => Promise<void>;
  /** Sheet music kept on the composite itself; a stem's own files are edited on its track. */
  addSheetMusic: (
    compositeId: string,
    addition: SheetMusicAddition,
  ) => Promise<void>;
  changeSheetMusic: (
    compositeId: string,
    sheetMusicId: string,
    change: SheetMusicChange,
  ) => Promise<void>;
  removeSheetMusic: (
    compositeId: string,
    sheetMusicId: string,
  ) => Promise<void>;
  replaceSheetMusicWithDrive: (
    compositeId: string,
    sheetMusicId: string,
    file: SavedDriveFile,
  ) => Promise<void>;
  /** Remembers whose lyrics the composite shows. */
  setLyricsStem: (compositeId: string, stemId: string) => Promise<void>;
  /** `ask-delete` when one stem would be left: nothing changes and the caller asks. */
  removeStem: (
    compositeId: string,
    stemId: string,
  ) => Promise<RemoveCompositeStemResult['outcome']>;
};

export const createCompositeStore = (
  options: CompositeStoreOptions,
): CompositeStore => {
  const listeners = new Set<() => void>();
  let snapshot: readonly CompositeTrack[] = [];

  const publish = (next: readonly CompositeTrack[]) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };

  const edit = createCompositeEdit({
    update: options.storage.update,
    publish,
    onStemsChanged: options.onStemsChanged,
  });

  return {
    ...createCompositeMarkerMethods({
      update: options.storage.update,
      publish,
    }),
    getSnapshot: () => snapshot,
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
    // A composite can also be removed outside this store (deleting its file or
    // folder in Files), so a composite that vanished since the last read has
    // its prepared stems dropped here too.
    refresh: async () => {
      const previousIds = snapshot.map(({ id }) => id);
      const next = await options.storage.list();
      const nextIds = new Set(next.map(({ id }) => id));

      publish(next);
      previousIds
        .filter((id) => !nextIds.has(id))
        .forEach((id) => options.onDeleted?.(id));
    },
    create: async (draft, createOptions) => {
      const composite = createCompositeTrack({
        draft,
        partPreferences: createOptions?.partPreferences,
      });

      if (!composite) {
        return null;
      }

      const next = await options.storage.update((composites) => [
        ...composites,
        composite,
      ]);

      await options
        .onCreated?.(composite, { folderId: createOptions?.folderId })
        .catch(() => undefined);
      publish(next);

      return composite;
    },
    rename: (compositeId, name) =>
      edit(compositeId, (composite) => renameComposite(composite, name)),
    remove: async (compositeId) => {
      publish(
        options.storage.remove
          ? await options.storage.remove(compositeId)
          : await options.storage.update((composites) =>
              composites.filter((composite) => composite.id !== compositeId),
            ),
      );
      options.onDeleted?.(compositeId);
    },
    renameStem: (compositeId, stemId, name) =>
      edit(compositeId, (composite) =>
        renameCompositeStem(composite, stemId, name),
      ),
    setStemOffset: (compositeId, stemId, offsetMs) =>
      edit(
        compositeId,
        (composite) => setCompositeStemOffset(composite, stemId, offsetMs),
        true,
      ),
    setStemMine: (compositeId, stemId, mine) =>
      edit(compositeId, (composite) =>
        setCompositeStemMine(composite, stemId, mine),
      ),
    relinkStem: (compositeId, stemId, trackId) =>
      edit(
        compositeId,
        (composite) => relinkCompositeStem(composite, stemId, trackId),
        true,
      ),
    addRecordingStem: async (compositeId, recording) => {
      let addedStemId: string | null = null;

      await edit(compositeId, (composite) => {
        const next = addCompositeRecordingStem(composite, recording);

        if (!next) {
          return composite;
        }

        addedStemId = next.stems[next.stems.length - 1]?.id ?? null;

        return next;
      });

      return addedStemId;
    },
    saveMixPreset: (compositeId, preset) =>
      edit(compositeId, (composite) =>
        saveCompositeMixPreset(composite, preset),
      ),
    renameMixPreset: (compositeId, presetId, name) =>
      edit(compositeId, (composite) =>
        renameCompositeMixPreset(composite, presetId, name),
      ),
    deleteMixPreset: (compositeId, presetId) =>
      edit(compositeId, (composite) =>
        deleteCompositeMixPreset(composite, presetId),
      ),
    setDefaultMix: (compositeId, mix) =>
      edit(compositeId, (composite) => setCompositeDefaultMix(composite, mix)),
    addSheetMusic: (compositeId, addition) =>
      edit(compositeId, (composite) =>
        addCompositeSheetMusic(composite, addition),
      ),
    changeSheetMusic: (compositeId, sheetMusicId, change) =>
      edit(compositeId, (composite) =>
        changeCompositeSheetMusic(composite, sheetMusicId, change),
      ),
    removeSheetMusic: (compositeId, sheetMusicId) =>
      edit(compositeId, (composite) =>
        removeCompositeSheetMusic(composite, sheetMusicId),
      ),
    replaceSheetMusicWithDrive: (compositeId, sheetMusicId, file) =>
      edit(compositeId, (composite) =>
        replaceCompositeSheetMusicWithDrive(composite, sheetMusicId, file),
      ),
    setLyricsStem: (compositeId, stemId) =>
      edit(compositeId, (composite) =>
        setCompositeLyricsStem(composite, stemId),
      ),
    removeStem: async (compositeId, stemId) => {
      let outcome: RemoveCompositeStemResult['outcome'] = 'unchanged';

      await edit(
        compositeId,
        (composite) => {
          const result = removeCompositeStem(composite, stemId);

          outcome = result.outcome;

          return result.outcome === 'removed' ? result.composite : composite;
        },
        true,
      );

      return outcome;
    },
  };
};
