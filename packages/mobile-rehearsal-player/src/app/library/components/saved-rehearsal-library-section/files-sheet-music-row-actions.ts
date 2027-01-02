import type { LibraryFilesRow } from '../../saved-rehearsal-library/library-files-model';
import { SAVE_COPY_LABEL } from '../../sheet-music/marked-copy/marked-copy-model';
import { isViewableSource } from '../../sheet-music/viewer/model';
import type { OptionsMenuAction } from '../options-menu-sheet/model';
import { attachRowActionSections } from '../options-menu-sheet/row-action-sections';
import type { ResolveFilesRowMenuActionsBaseOptions } from './files-row-actions-model';

/**
 * A saved score's menu in Files, the same one the Sheet music view offers. It
 * has no playback rows, and `Remove from library` takes the record with every
 * link to it: the file itself and the links on tracks stay.
 */
export const resolveSheetMusicFileMenuActions = (
  options: Pick<
    ResolveFilesRowMenuActionsBaseOptions,
    | 'canMutateLibrary'
    | 'getSheetMusicOfflineActions'
    | 'isSavedLibraryMutating'
    | 'onAddSheetMusicToTracks'
    | 'onMoveFileNode'
    | 'onRemoveSheetMusic'
    | 'onRenameFileNode'
    | 'onSaveSheetMusicCopy'
  >,
  row: Extract<LibraryFilesRow, { kind: 'sheet-music' }>,
): OptionsMenuAction[] => {
  const disabled = !options.canMutateLibrary || options.isSavedLibraryMutating;
  const { onSaveSheetMusicCopy } = options;
  const idPrefix = `sheet-music:${row.fileLink.id}`;

  const removeAction: OptionsMenuAction = {
    disabled,
    id: `${idPrefix}:remove-from-library`,
    label: 'Remove from library',
    onPress: () => {
      options.onRemoveSheetMusic(row.sheetMusic);
    },
    tone: 'destructive',
  };

  return [
    ...attachRowActionSections([
      {
        disabled,
        id: `${idPrefix}:rename`,
        label: 'Rename',
        onPress: () => {
          options.onRenameFileNode(row);
        },
        tone: 'secondary',
      },
      {
        disabled,
        id: `${idPrefix}:move-to-folder`,
        label: 'Move to folder',
        onPress: () => {
          options.onMoveFileNode(row);
        },
        tone: 'secondary',
      },
      {
        disabled,
        id: `${idPrefix}:add-to-tracks`,
        label: 'Add to tracks',
        onPress: () => {
          options.onAddSheetMusicToTracks(row.sheetMusic);
        },
        tone: 'secondary',
      },
    ]),
    ...options.getSheetMusicOfflineActions(row.sheetMusic),
    ...(onSaveSheetMusicCopy && isViewableSource(row.sheetMusic.source)
      ? attachRowActionSections([
          {
            id: `${idPrefix}:save-copy`,
            label: SAVE_COPY_LABEL,
            onPress: () => {
              onSaveSheetMusicCopy(row.sheetMusic);
            },
          },
        ])
      : []),
    ...attachRowActionSections([removeAction]),
  ];
};
