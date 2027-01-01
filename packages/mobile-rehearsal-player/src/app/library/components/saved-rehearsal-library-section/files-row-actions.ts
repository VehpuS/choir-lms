import type { LibraryFilesRow } from '../../saved-rehearsal-library/library-files-model';
import type { OptionsMenuAction } from '../options-menu-sheet/model';
import { attachRowActionSections } from '../options-menu-sheet/row-action-sections';
import { requestBundleFlow } from '../../bundle/bundle-flow-request';
import { requestFolderOffline } from '../../offline/folder-offline-request';
import { isOfflineStorageSupported } from '../../offline/offline-actions';
import { resolveSavedPlaylistMenu } from '../saved-item-menu/saved-item-menus';
import { resolveCompositeFileMenuActions } from './files-composite-row-actions';
import { resolveSheetMusicFileMenuActions } from './files-sheet-music-row-actions';
import {
  resolveFileLinkViewActions,
  resolveLoopMenuActions,
  resolveTrackMenuActions,
} from './files-playable-row-actions';
import {
  FOLDER_ACTION_ORDER,
  getDeleteFromFolderConfirmationCopy,
  getTrackRemoveFromLibraryPlacementLabel,
  sortActionsByLabelOrder,
} from './files-row-actions-contract';
import type { ResolveFilesRowMenuActionsBaseOptions } from './files-row-actions-model';

const resolvePlaylistMenuActions = (
  options: ResolveFilesRowMenuActionsBaseOptions,
  row: Extract<LibraryFilesRow, { kind: 'playlist' }>,
) => {
  return resolveSavedPlaylistMenu(
    {
      isMutating: !options.canMutatePlaylists || options.isPlaylistMutating,
      onAddItems: () => {
        options.onOpenPlaylistAddItems(row.playlist.id);
      },
      onEditTags: () => {
        options.onOpenPlaylistTagEditor(row.playlist.id);
      },
      onRemoveFromLibrary: () => {
        options.onRemovePlaylist(row.playlist.id);
      },
    },
    {
      idPrefix: `playlist:${row.fileLink.id}`,
      viewActions: resolveFileLinkViewActions(options, row),
    },
  );
};

const resolveFolderMenuActions = (
  options: ResolveFilesRowMenuActionsBaseOptions,
  row: Extract<LibraryFilesRow, { kind: 'folder' }>,
) => {
  // Every track and loop beneath the folder; the Files selection handles it.
  const offlineActions = isOfflineStorageSupported
    ? (['keep-offline', 'remove-offline'] as const).map((action) => ({
        id: `folder:${row.folder.id}:${action}`,
        label:
          action === 'keep-offline' ? 'Keep offline' : 'Remove from offline',
        onPress: () => {
          requestFolderOffline({ action, folderId: row.folder.id });
        },
        tone: 'secondary' as const,
      }))
    : [];
  const actions = [
    ...offlineActions,
    {
      disabled: !options.canMutateLibrary || options.isSavedLibraryMutating,
      id: `folder:${row.folder.id}:edit-tags`,
      label: 'Edit tags',
      onPress: () => {
        options.onOpenFolderTagEditor(row.folder.id);
      },
      tone: 'secondary' as const,
    },
    {
      id: `folder:${row.folder.id}:share`,
      label: 'Share…',
      onPress: () => {
        requestBundleFlow({
          kind: 'share',
          folderId: row.folder.id,
          folderName: row.folder.name,
        });
      },
    },
    {
      disabled: !options.canMutateLibrary || options.isSavedLibraryMutating,
      id: `folder:${row.folder.id}:rename`,
      label: 'Rename',
      onPress: () => {
        options.onRenameFileNode(row);
      },
    },
    {
      disabled: !options.canMutateLibrary || options.isSavedLibraryMutating,
      id: `folder:${row.folder.id}:move-to-folder`,
      label: 'Move to folder',
      onPress: () => {
        options.onMoveFileNode(row);
      },
    },
    {
      disabled: !options.canMutateLibrary || options.isSavedLibraryMutating,
      id: `folder:${row.folder.id}:delete-from-folder`,
      label: 'Delete from folder',
      onPress: () => {
        options.onDeleteFileNode(row);
      },
      tone: 'destructive' as const,
    },
  ];

  return attachRowActionSections(
    sortActionsByLabelOrder(actions, FOLDER_ACTION_ORDER),
  );
};

export const resolveFilesRowMenuActions = (
  options: ResolveFilesRowMenuActionsBaseOptions & {
    row: LibraryFilesRow;
  },
): OptionsMenuAction[] => {
  switch (options.row.kind) {
    case 'folder':
      return resolveFolderMenuActions(options, options.row);
    case 'composite':
      return resolveCompositeFileMenuActions(options, options.row);
    case 'loop':
      return resolveLoopMenuActions(options, options.row);
    case 'playlist':
      return resolvePlaylistMenuActions(options, options.row);
    case 'sheet-music':
      return resolveSheetMusicFileMenuActions(options, options.row);
    case 'track':
      return resolveTrackMenuActions(options, options.row);
  }
};

export const resolveFilesRowMenuTitle = (row: LibraryFilesRow) => {
  if (row.kind === 'folder') {
    return row.folder.name;
  }

  return row.label;
};

export {
  getDeleteFromFolderConfirmationCopy,
  getTrackRemoveFromLibraryPlacementLabel,
};
