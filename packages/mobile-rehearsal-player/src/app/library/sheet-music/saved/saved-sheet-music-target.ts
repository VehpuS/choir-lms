import type { LibrarySheetMusic } from '@org/audio-library-models';

import type { SheetMusicOps } from '../../composite/content/composite-sheet-music-ops';
import { isViewableSource, resolveExternalUrl } from '../viewer/model';
import type { SavedSheetMusicStore } from './saved-sheet-music-store';

/** What opening a saved score does: the viewer, or the link outside the app. */
export type SavedSheetMusicTarget =
  | { kind: 'viewer'; sheetMusicId: string }
  | { kind: 'external'; url: string };

export const resolveSavedSheetMusicTarget = (
  saved: readonly LibrarySheetMusic[],
  sheetMusicId: string,
): SavedSheetMusicTarget | null => {
  const source = saved.find(({ id }) => id === sheetMusicId)?.source;

  if (!source) {
    return null;
  }

  return isViewableSource(source)
    ? { kind: 'viewer', sheetMusicId }
    : { kind: 'external', url: resolveExternalUrl(source) };
};

const attempt = async (write: () => Promise<boolean>): Promise<boolean> => {
  try {
    return await write();
  } catch {
    return false;
  }
};

/**
 * The viewer's writes for a saved score, all on the library's own record. Its
 * list is one file long, so nothing is added to it from here.
 */
export const createSavedSheetMusicOps = (
  store: Pick<SavedSheetMusicStore, 'change' | 'remove' | 'replaceWithDrive'>,
): SheetMusicOps => ({
  add: async () => false,
  update: (id, change) => attempt(() => store.change(id, change)),
  remove: (id) =>
    attempt(async () => {
      await store.remove(id);
      return true;
    }),
  replaceWithDrive: (id, file) =>
    attempt(() => store.replaceWithDrive(id, file)),
});
