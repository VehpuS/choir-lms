import { useState } from 'react';
import type {
  NamedLoop,
  PlayableItem,
  RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

import type { DriveSessionMenuController } from '../../../auth/google-drive/components/drive-session-menu/drive-session-menu-controller';
import type { DriveLibrarySource } from '../../drive/utils/drive-library-view-model';
import type { LibraryFilesRow } from '../../saved-rehearsal-library/library-files-model';
import type { useRehearsalLibraryController } from '../../saved-rehearsal-library/use-rehearsal-library-controller';
import type { UseLibraryFilesResult } from '../../saved-rehearsal-library/use-library-files';
import { CompositePlaylistPicker } from '../../composite/list/composite-playlist-picker';
import { resolveCompositeOfflineMenuActions } from '../../composite/list/composite-offline-menu';
import { requestLibrarySheetMusic } from '../../sheet-music/saved/library-sheet-music-requests';
import { buildRemoveSheetMusicConfirmation } from '../../sheet-music/saved/remove-sheet-music-copy';
import { resolveSheetMusicOfflineActions } from '../../sheet-music/saved/sheet-music-offline-menu';
import { useLibrarySelectionServices } from '../../selection/library-selection-services';
import {
  useHasLyricsFor,
  useRecordingCountFor,
} from '../saved-item-menu/saved-item-availability-context';
import { resolveFilesRowMenuActions } from './files-row-actions';
import type { FileLinkLibraryFilesRow } from './files-row-actions-model';
import { createTrackRemoveFromLibraryConfirmation } from './library-files-delete-copy';
import { requestLibraryFilesDeleteConfirmation } from './library-files-delete-flow';
import { LibraryFilesDestinationPickerSheet } from './library-files-destination-picker-sheet';
import {
  getRowSource,
  getTrackRowSource,
  showTrackRowSourceInAdd,
} from './files-row-identity';
import { useLibraryFilesPlacementFlow } from './use-library-files-placement-flow';
import { LibraryFilesRenameDialog } from './library-files-rename-dialog';
import { TrackRenameCopiesDialog } from './track-rename-copies-dialog';
import { countTrackCopies } from '../../saved-rehearsal-library/track-rename-model';
import { type LibraryFilesSuccessFeedback } from './library-files-success-feedback';
import { useLibraryFilesConfirmationFlow } from '../../selection/use-library-files-confirmation-flow';
import { COPIES_SUPPORTED } from '../../sheet-music/marked-copy/copy-tools';
import { openSheetMusicCopy } from '../../sheet-music/library-view/open-sheet-music-row';

type UseLibraryFilesRowActionFlowsOptions = {
  authorization?: DriveSessionMenuController;
  canMutateLibrary: boolean;
  canMutateLoops: boolean;
  canMutatePlaylists: boolean;
  canQueueAsNext: boolean;
  files: UseLibraryFilesResult;
  isLoopBuilderPreparing: boolean;
  isLoopMutating: boolean;
  isPlaylistMutating: boolean;
  isSavedLibraryMutating: boolean;
  pendingLoopBuilderSourceId: string | null;
  onEditLoop: (loop: NamedLoop) => void;
  onOpenLoopBuilderForSource: (source: DriveLibrarySource) => void;
  onOpenLoopPlaylistSelector: (loopId: string) => void;
  onOpenFolderTagEditor: (folder: RehearsalLibraryFolderNode) => void;
  onOpenPlaylistAddItems: (playlistId: string) => void;
  onOpenPlaylistTagEditor: (playlistId: string) => void;
  onOpenSourcePlaylistSelector: (sourceId: string) => void;
  onOpenSourceTagEditor: (source: DriveLibrarySource) => void;
  onOpenLoopTagEditor: (loopId: string) => void;
  onShowSuccessFeedback?: (feedback: LibraryFilesSuccessFeedback) => void;
  onQueuePlayableItemNext: (playableItem: PlayableItem) => void;
  onQueuePlayableItemUpNext: (playableItem: PlayableItem) => void;
  onRemoveSource: (source: DriveLibrarySource) => void;
  /** The Loops / Playlists views' removal flows, shared by Files (2.12). */
  onRemoveLoop: (loop: NamedLoop) => void;
  onRemovePlaylist: (playlistId: string) => void;
  onViewTrackLoops: (sourceId: string) => void;
  originalLocationActions: ReturnType<
    typeof useRehearsalLibraryController
  >['originalLocation'];
};

export const useLibraryFilesRowActionFlows = ({
  authorization,
  canMutateLibrary,
  canMutateLoops,
  canMutatePlaylists,
  canQueueAsNext,
  files,
  isLoopBuilderPreparing,
  isLoopMutating,
  isPlaylistMutating,
  isSavedLibraryMutating,
  pendingLoopBuilderSourceId,
  onEditLoop,
  onOpenLoopBuilderForSource,
  onOpenLoopPlaylistSelector,
  onOpenFolderTagEditor,
  onOpenPlaylistAddItems,
  onOpenPlaylistTagEditor,
  onOpenSourcePlaylistSelector,
  onOpenSourceTagEditor,
  onOpenLoopTagEditor,
  onShowSuccessFeedback,
  onQueuePlayableItemNext,
  onQueuePlayableItemUpNext,
  onRemoveSource,
  onRemoveLoop,
  onRemovePlaylist,
  onViewTrackLoops,
  originalLocationActions,
}: UseLibraryFilesRowActionFlowsOptions) => {
  const confirmationFlow = useLibraryFilesConfirmationFlow();
  const { acknowledge, collections, createPlaylist, updatePlaylist } =
    useLibrarySelectionServices();
  const [compositePlaylistId, setCompositePlaylistId] = useState<string | null>(
    null,
  );
  const compositeForPlaylist =
    collections.composites?.find(({ id }) => id === compositePlaylistId) ??
    null;
  const hasLyricsFor = useHasLyricsFor();
  const recordingCountFor = useRecordingCountFor();
  const placement = useLibraryFilesPlacementFlow({
    files,
    onShowSuccessFeedback,
  });
  const {
    clearCopiesChoice,
    clearRenameIssue,
    handleChooseCopies,
    handleSubmitRename,
    isFileActionMutating,
    pendingCopiesChoiceName,
    pendingDestinationAction,
    pendingRenameRow,
    renameDraftName,
    renameIssue,
    setPendingDestinationAction,
    setPendingRenameRow,
    setRenameDraftName,
  } = placement;

  const handleDeleteFileNode = (row: LibraryFilesRow) => {
    requestLibraryFilesDeleteConfirmation({
      files,
      onShowSuccessFeedback,
      requestConfirmation: confirmationFlow.requestConfirmation,
      row,
    });
  };

  return {
    createMenuActions(row: LibraryFilesRow) {
      return resolveFilesRowMenuActions({
        canMutateLibrary,
        canMutateLoops,
        canMutatePlaylists,
        canQueueAsNext,
        onSaveSheetMusicCopy: COPIES_SUPPORTED ? openSheetMusicCopy : undefined,
        getSheetMusicOfflineActions: (sheetMusic) =>
          resolveSheetMusicOfflineActions(sheetMusic, acknowledge),
        getCompositeOfflineActions: (composite) =>
          resolveCompositeOfflineMenuActions({
            acknowledge,
            composite,
            sources: collections.sources,
          }),
        hasLyricsFor,
        recordingCountFor,
        canReconnectLibrarySource: Boolean(
          authorization?.canStartAuthorization && !authorization.isBusy,
        ),
        isLoopBuilderPreparing,
        isLoopMutating,
        isPlaylistMutating,
        isSavedLibraryMutating,
        pendingLoopBuilderSourceId,
        onCreateFileLinkCopy(rowToCopy: FileLinkLibraryFilesRow) {
          setPendingDestinationAction({ kind: 'copy', row: rowToCopy });
        },
        onDeleteFileNode: handleDeleteFileNode,
        onMoveFileNode(rowToMove) {
          setPendingDestinationAction({ kind: 'move', row: rowToMove });
        },
        onOpenCompositePlaylistSelector: setCompositePlaylistId,
        onOpenFolder(folderId) {
          files.openFolder(folderId);
        },
        onOpenFolderTagEditor(folderId) {
          if (row.kind === 'folder' && row.folder.id === folderId) {
            onOpenFolderTagEditor(row.folder);
          }
        },
        onEditLoop,
        onOpenLoopBuilder(sourceId) {
          const source = getRowSource(row, sourceId);

          if (source) {
            onOpenLoopBuilderForSource(source);
          }
        },
        onOpenLoopPlaylistSelector,
        onOpenLoopTagEditor,
        onOpenPlaylistAddItems,
        onOpenPlaylistTagEditor,
        onOpenSourceInGoogleDrive(sourceId) {
          const source = getTrackRowSource(row, sourceId);

          if (source) {
            originalLocationActions.openSourceInGoogleDrive(source);
          }
        },
        onOpenSourcePlaylistSelector,
        onOpenSourceTagEditor(sourceId) {
          const source = getTrackRowSource(row, sourceId);

          if (source) {
            onOpenSourceTagEditor(source);
          }
        },
        onQueuePlayableItemNext,
        onQueuePlayableItemUpNext,
        onReconnectLibrarySource() {
          void authorization?.startAuthorization();
        },
        onRenameFileNode(rowToRename) {
          clearRenameIssue();
          setPendingRenameRow(rowToRename);
          setRenameDraftName(rowToRename.label);
        },
        onRemoveLibrarySource() {
          if (row.kind !== 'track') {
            return;
          }

          const impact = files.getTrackRemoveFromLibraryImpact(row.source.id);

          confirmationFlow.requestConfirmation({
            content: createTrackRemoveFromLibraryConfirmation(row, impact),
            // This dialog is the confirmation; the removal itself must not ask
            // again.
            onConfirm: () => {
              onRemoveSource(row.source);
            },
          });
        },
        onRemoveLoop,
        onRemovePlaylist,
        onAddSheetMusicToTracks({ source }) {
          requestLibrarySheetMusic({
            kind: 'add-to-tracks',
            onNote: acknowledge,
            source,
          });
        },
        onRemoveSheetMusic(sheetMusic) {
          confirmationFlow.requestConfirmation({
            content: buildRemoveSheetMusicConfirmation(sheetMusic),
            onConfirm: async () => {
              await files.bulk.removeFromLibrary({
                sheetMusicIds: [sheetMusic.id],
              });
            },
          });
        },
        onViewTrackLoops,
        onShowSourceInAdd(sourceId) {
          showTrackRowSourceInAdd({
            row,
            showSourceInAdd: originalLocationActions.showSourceInAdd,
            sourceId,
          });
        },
        pendingSourceLocationAction:
          originalLocationActions.pendingSourceLocationAction,
        row,
      });
    },
    destinationPicker: (
      <LibraryFilesDestinationPickerSheet
        action={pendingDestinationAction}
        files={files}
        isVisible={
          pendingDestinationAction !== null && pendingRenameRow === null
        }
        placement={placement}
      />
    ),
    compositePlaylistPicker: compositeForPlaylist ? (
      <CompositePlaylistPicker
        composite={compositeForPlaylist}
        createPlaylist={createPlaylist}
        onAdded={acknowledge}
        onClose={() => {
          setCompositePlaylistId(null);
        }}
        playlists={collections.playlists}
        updatePlaylist={updatePlaylist}
      />
    ) : null,
    isRenamingPlaylist: pendingRenameRow?.kind === 'playlist',
    renameDialog: (
      <>
        <LibraryFilesRenameDialog
          isMutating={isFileActionMutating}
          isVisible={
            pendingRenameRow !== null && pendingCopiesChoiceName === null
          }
          issue={renameIssue}
          onCancel={() => {
            clearRenameIssue();
            setPendingRenameRow(null);
            setRenameDraftName('');
          }}
          onChange={(nextValue) => {
            clearRenameIssue();
            setRenameDraftName(nextValue);
          }}
          onRecoverSuggestedName={handleSubmitRename}
          onSubmit={() => {
            handleSubmitRename();
          }}
          value={renameDraftName}
        />
        <TrackRenameCopiesDialog
          copyCount={
            pendingRenameRow?.kind === 'track'
              ? countTrackCopies(files.fileLinks, pendingRenameRow.source.id)
              : 0
          }
          isMutating={isFileActionMutating}
          isVisible={pendingCopiesChoiceName !== null}
          newName={pendingCopiesChoiceName?.trim() ?? ''}
          onCancel={clearCopiesChoice}
          onChoose={handleChooseCopies}
          previousName={pendingRenameRow?.label ?? ''}
        />
        {confirmationFlow.confirmationDialog}
      </>
    ),
  };
};
