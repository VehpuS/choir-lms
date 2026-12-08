import type { PlacementItem, PlacementMode } from '@org/audio-library-runtime';
import { useCallback, useMemo, type ReactNode } from 'react';

import {
  toPlacementItems,
  type FilesSelectionItem,
} from '../saved-rehearsal-library/files-selection';
import { type BulkOperationResult } from '../saved-rehearsal-library/library-files-bulk-operations';
import type { UseLibraryFilesResult } from '../saved-rehearsal-library/use-library-files';
import type { BulkActionHandlers } from './bulk-action-assembly';
import type { BulkAcknowledgment } from './bulk-playback-run';
import { useLibrarySelectionServices } from './library-selection-services';
import { getBulkPlacementAcknowledgment } from './files-bulk-copy';
import { useFilesBulkPlacement } from './use-files-bulk-placement';
import { useLibraryFilesBulkRemovalActions } from './use-library-files-bulk-removal-actions';

type UseLibraryFilesBulkNodeActionsOptions = {
  files: UseLibraryFilesResult;
  /**
   * The nodes a copy or move acts on. Files reads them from the tree; the
   * views without folder links supply synthetic ones (see `entity-selection`).
   */
  getPlacementItems?: () => PlacementItem[];
  /** The selection in display order. */
  items: readonly FilesSelectionItem[];
  /** Called once an action finished, so the view can leave selection mode. */
  onCompleted: () => void;
};

const UNDO_LABEL = 'Undo';

/**
 * The Files bulk actions that act on the selected nodes themselves (design
 * Decision 10): copy and move through one destination picker and one conflict
 * list, `Delete from folder` and `Remove from library` through one aggregated
 * confirmation each. Persistence goes through `files.bulk`, one write per
 * action; copy and move acknowledge with an `Undo`.
 */
export const useLibraryFilesBulkNodeActions = ({
  files,
  getPlacementItems,
  items,
  onCompleted,
}: UseLibraryFilesBulkNodeActionsOptions) => {
  const services = useLibrarySelectionServices();
  const { tree } = files;

  const acknowledgeUndo = useCallback(
    (result: BulkOperationResult): BulkAcknowledgment =>
      result.didComplete
        ? { message: 'The change was reversed.', title: 'Undone' }
        : {
            message:
              result.issue?.message ?? 'Some items may not have been changed.',
            title: result.issue?.title ?? 'Could not undo',
          },
    [],
  );

  const placement = useFilesBulkPlacement({
    files,
    onPlaced: ({ destinationFolderId, destinationName, mode, result }) => {
      const { placed } = result;

      services.acknowledge({
        ...getBulkPlacementAcknowledgment({
          destinationName,
          mode,
          placedCount: result.placedCount,
          skippedCount: result.skippedCount,
        }),
        // The view already shows the destination when it is the current folder.
        action:
          destinationFolderId === files.explorer?.currentFolder.id
            ? undefined
            : {
                folderId: destinationFolderId,
                label: `Open ${destinationName}`,
              },
        undo:
          placed && result.placedCount > 0
            ? {
                label: UNDO_LABEL,
                run: async () => {
                  services.acknowledge(
                    acknowledgeUndo(await files.bulk.undoPlacement(placed)),
                  );
                },
              }
            : undefined,
      });
      onCompleted();
    },
  });
  const startPlacementFlow = placement.start;

  const startPlacement = useCallback(
    (mode: PlacementMode) => {
      if (!tree) {
        return;
      }

      startPlacementFlow(
        mode,
        getPlacementItems?.() ?? toPlacementItems(items, tree).placementItems,
      );
    },
    [getPlacementItems, items, startPlacementFlow, tree],
  );

  const removal = useLibraryFilesBulkRemovalActions({
    files,
    items,
    onCompleted,
  });

  const handlers = useMemo<BulkActionHandlers>(
    () => ({
      'copy-to-folder': () => {
        startPlacement('copy');
      },
      'delete-from-folder': removal.deleteFromFolder,
      'move-to-folder': () => {
        startPlacement('move');
      },
      'remove-from-library': removal.removeFromLibrary,
    }),
    [removal.deleteFromFolder, removal.removeFromLibrary, startPlacement],
  );

  const nodes: ReactNode = (
    <>
      {placement.nodes}
      {removal.confirmationDialog}
    </>
  );

  return { handlers, nodes };
};
