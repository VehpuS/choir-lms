import type { LibrarySheetMusic } from '@org/audio-library-models';
import { Linking } from 'react-native';

import { requestSavedItemAction } from '../../components/saved-item-menu/saved-item-requests';
import { resolveExternalUrl } from '../viewer/model';
import type {
  SheetMusicLibraryRow,
  SheetMusicOwner,
} from './sheet-music-library-model';

/**
 * Opens a row's score. A saved one opens as itself; one that is only on tracks
 * opens as its first owner's, so its parts and layout are saved there.
 */
export const openSheetMusicRow = (row: SheetMusicLibraryRow): void => {
  if (row.isExternal) {
    void Linking.openURL(resolveExternalUrl(row.source));
    return;
  }

  if (row.saved) {
    requestSavedItemAction({
      action: 'library-sheet-music-view',
      id: row.saved.id,
      kind: 'track',
    });
    return;
  }

  const [owner] = row.owners;

  if (owner) {
    requestSavedItemAction({
      action:
        owner.kind === 'track' ? 'sheet-music-view' : 'composite-sheet-music',
      id: owner.id,
      kind: 'track',
      sheetMusicId: owner.source.id,
    });
  }
};

/** Opens a saved score with `Save a copy with marks` over it. */
export const openSheetMusicCopy = ({
  id,
}: Pick<LibrarySheetMusic, 'id'>): void => {
  requestSavedItemAction({
    action: 'library-sheet-music-view',
    id,
    kind: 'track',
    savesCopy: true,
  });
};

/** Opens the `Sheet music` list of the track or composite that links the file. */
export const openSheetMusicOwner = (owner: SheetMusicOwner): void => {
  requestSavedItemAction({
    action: owner.kind === 'track' ? 'sheet-music' : 'composite-sheet-music',
    id: owner.id,
    kind: 'track',
  });
};
