import type { LibrarySheetMusic } from '@org/audio-library-models';

import { LibraryFilesDestinationPickerSheet } from '../../components/saved-rehearsal-library-section/library-files-destination-picker-sheet';
import { LibraryFilesRenameDialog } from '../../components/saved-rehearsal-library-section/library-files-rename-dialog';
import { useLibraryFilesPlacementFlow } from '../../components/saved-rehearsal-library-section/use-library-files-placement-flow';
import type { BulkAcknowledgment } from '../../selection/bulk-playback-run';
import { useLibraryFilesConfirmationFlow } from '../../selection/use-library-files-confirmation-flow';
import type { LibraryFilesSheetMusicRow } from '../../saved-rehearsal-library/library-files-model';
import type { UseLibraryFilesResult } from '../../saved-rehearsal-library/use-library-files';
import { buildRemoveSheetMusicConfirmation } from '../saved/remove-sheet-music-copy';

const RENAME_DESCRIPTION =
  'Update the name of this sheet music. Tracks that use it keep their own name for it.';

/**
 * Rename, move and remove for a saved score outside Files. It is a library
 * file, so these are the Files row's own flows over its link in the tree.
 */
export const useSavedSheetMusicActions = ({
  acknowledge,
  files,
}: {
  acknowledge: (acknowledgment: BulkAcknowledgment) => void;
  files: UseLibraryFilesResult;
}) => {
  const confirmation = useLibraryFilesConfirmationFlow();
  const placement = useLibraryFilesPlacementFlow({
    files,
    onShowSuccessFeedback: acknowledge,
  });
  const { pendingDestinationAction, pendingRenameRow } = placement;

  /** The score's row as Files shows it, or null before the tree has its link. */
  const rowFor = (
    sheetMusic: LibrarySheetMusic,
  ): LibraryFilesSheetMusicRow | null => {
    const fileLink = files.fileLinks.find(
      ({ entityId, entityKind }) =>
        entityKind === 'sheet-music' && entityId === sheetMusic.id,
    );

    return fileLink
      ? {
          fileLink,
          kind: 'sheet-music',
          label: sheetMusic.source.label,
          sheetMusic,
          supportingLabel: '',
        }
      : null;
  };

  return {
    dialogs: (
      <>
        <LibraryFilesDestinationPickerSheet
          action={pendingDestinationAction}
          files={files}
          isVisible={
            pendingDestinationAction !== null && pendingRenameRow === null
          }
          placement={placement}
        />
        <LibraryFilesRenameDialog
          description={RENAME_DESCRIPTION}
          isMutating={placement.isFileActionMutating}
          isVisible={pendingRenameRow !== null}
          issue={placement.renameIssue}
          onCancel={() => {
            placement.clearRenameIssue();
            placement.setPendingRenameRow(null);
            placement.setRenameDraftName('');
          }}
          onChange={(name) => {
            placement.clearRenameIssue();
            placement.setRenameDraftName(name);
          }}
          onRecoverSuggestedName={placement.handleSubmitRename}
          onSubmit={() => placement.handleSubmitRename()}
          value={placement.renameDraftName}
        />
        {confirmation.confirmationDialog}
      </>
    ),
    move: (sheetMusic: LibrarySheetMusic) => {
      const row = rowFor(sheetMusic);

      if (row) {
        placement.setPendingDestinationAction({ kind: 'move', row });
      }
    },
    remove: (sheetMusic: LibrarySheetMusic) => {
      confirmation.requestConfirmation({
        content: buildRemoveSheetMusicConfirmation(sheetMusic),
        onConfirm: async () => {
          const { issue } = await files.bulk.removeFromLibrary({
            sheetMusicIds: [sheetMusic.id],
          });

          // Files shows its issue itself; this view says it here.
          if (issue) {
            files.clearIssue();
            acknowledge({ message: issue.message, title: issue.title });
          }
        },
      });
    },
    rename: (sheetMusic: LibrarySheetMusic) => {
      const row = rowFor(sheetMusic);

      if (row) {
        placement.setPendingRenameRow(row);
        placement.setRenameDraftName(row.label);
      }
    },
  };
};
