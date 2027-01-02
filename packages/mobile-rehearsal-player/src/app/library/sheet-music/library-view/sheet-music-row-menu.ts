import type { LibrarySheetMusic } from '@org/audio-library-models';

import type { OptionsMenuAction } from '../../components/options-menu-sheet/model';
import { attachRowActionSections } from '../../components/options-menu-sheet/row-action-sections';
import { SAVE_COPY_LABEL } from '../marked-copy/marked-copy-model';
import { openSheetMusicOwner } from './open-sheet-music-row';
import type { SheetMusicLibraryRow } from './sheet-music-library-model';

type SheetMusicRowMenuOptions = {
  canMutateLibrary: boolean;
  /** `Keep offline` for a saved score; empty where it cannot be kept. */
  getOfflineActions: (saved: LibrarySheetMusic) => OptionsMenuAction[];
  onAddToTracks: (row: SheetMusicLibraryRow) => void;
  onCopyToLibrary: (row: SheetMusicLibraryRow) => void;
  onMove: (saved: LibrarySheetMusic) => void;
  onRemove: (saved: LibrarySheetMusic) => void;
  onRename: (saved: LibrarySheetMusic) => void;
  /** `Save a copy with marks`; absent where no copy can be made. */
  onSaveCopy?: (saved: LibrarySheetMusic) => void;
};

const MANAGE_SECTION = 'manage';

/** A saved score's own actions, or for one only on tracks, the copy and its owners. */
export const resolveSheetMusicRowMenu = (
  row: SheetMusicLibraryRow,
  options: SheetMusicRowMenuOptions,
): OptionsMenuAction[] => {
  const disabled = !options.canMutateLibrary;
  const { saved } = row;
  const { onSaveCopy } = options;

  if (saved) {
    return [
      ...attachRowActionSections([
        {
          disabled,
          id: 'rename',
          label: 'Rename',
          onPress: () => options.onRename(saved),
        },
        {
          disabled,
          id: 'move-to-folder',
          label: 'Move to folder',
          onPress: () => options.onMove(saved),
        },
        {
          disabled,
          id: 'add-to-tracks',
          label: 'Add to tracks',
          onPress: () => options.onAddToTracks(row),
        },
      ]),
      ...options.getOfflineActions(saved),
      ...(onSaveCopy && !row.isExternal
        ? attachRowActionSections([
            {
              id: 'save-copy',
              label: SAVE_COPY_LABEL,
              onPress: () => onSaveCopy(saved),
            },
          ])
        : []),
      ...attachRowActionSections([
        {
          disabled,
          id: 'remove-from-library',
          label: 'Remove from library',
          onPress: () => options.onRemove(saved),
          tone: 'destructive',
        },
      ]),
    ];
  }

  return [
    ...attachRowActionSections([
      {
        disabled,
        id: 'copy-to-library',
        label: 'Copy to library',
        onPress: () => options.onCopyToLibrary(row),
      },
      {
        disabled,
        id: 'add-to-tracks',
        label: 'Add to other tracks',
        onPress: () => options.onAddToTracks(row),
      },
    ]),
    // A track's name is its own, so these carry the icon the label map can't give.
    ...row.owners.map(
      (owner): OptionsMenuAction => ({
        icon: owner.kind === 'track' ? 'music-note-outline' : 'tune-variant',
        id: `manage:${owner.kind}:${owner.id}`,
        label:
          row.owners.length === 1
            ? `Manage on its ${owner.kind}`
            : `Manage on ${owner.name}`,
        onPress: () => openSheetMusicOwner(owner),
        section: MANAGE_SECTION,
      }),
    ),
  ];
};
