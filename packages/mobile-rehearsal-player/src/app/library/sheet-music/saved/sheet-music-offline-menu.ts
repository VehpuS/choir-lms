import type { LibrarySheetMusic } from '@org/audio-library-models';

import type { OptionsMenuAction } from '../../components/options-menu-sheet/model';
import { getKeepableScoreFile } from '../../offline/offline-actions';
import { resolveOfflineMenuActions } from '../../offline/offline-menu-action';
import { offlineStateStore } from '../../offline/offline-state';
import type { OfflineState } from '../../offline/offline-state-store';
import { toLibraryScoreOwnerId } from '../../playback/audio-cache/library-score-owner';
import {
  requestLibrarySheetMusic,
  type LibrarySheetMusicNote,
} from './library-sheet-music-requests';

/**
 * Whether a saved score is kept offline for itself. One that is only kept with
 * a track reads as not kept: it would go with that track.
 */
export const getSheetMusicOfflineState = ({
  id,
  source,
}: LibrarySheetMusic): OfflineState => {
  const file = getKeepableScoreFile(source);

  if (!file) {
    return 'none';
  }

  if (offlineStateStore.getState(file.fileId) === 'downloading') {
    return 'downloading';
  }

  return offlineStateStore.isKeptFor(file.fileId, toLibraryScoreOwnerId(id))
    ? 'kept'
    : 'none';
};

/**
 * `Keep offline` or `Remove from offline` for a saved score. Empty for a page
 * or a web link, which cannot be stored, and where nothing can be kept.
 */
export const resolveSheetMusicOfflineActions = (
  sheetMusic: LibrarySheetMusic,
  onNote: (note: LibrarySheetMusicNote) => void,
): OptionsMenuAction[] => {
  if (!getKeepableScoreFile(sheetMusic.source)) {
    return [];
  }

  const request = (kind: 'keep-offline' | 'remove-offline') => () =>
    requestLibrarySheetMusic({ kind, onNote, sheetMusic });

  return resolveOfflineMenuActions(
    {
      canKeep: true,
      onKeep: request('keep-offline'),
      onRemove: request('remove-offline'),
      state: getSheetMusicOfflineState(sheetMusic),
    },
    `sheet-music:${sheetMusic.id}`,
  ).map((action) => ({ ...action, section: 'organize' }));
};
