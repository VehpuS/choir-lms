import type {
  BulkOperationResult,
  PlacedNodes,
} from '../saved-rehearsal-library/library-files-bulk-operations';
import type { BulkAcknowledgment } from './bulk-playback-run';
import { getBulkPlacementAcknowledgment } from './files-bulk-copy';
import type { FilesBulkPlacementOutcome } from './use-files-bulk-placement';

const UNDO_LABEL = 'Undo';

/** What an `Undo` of a copy or move reports. */
export const getBulkUndoAcknowledgment = (
  result: BulkOperationResult,
): BulkAcknowledgment =>
  result.didComplete
    ? { message: 'The change was reversed.', title: 'Undone' }
    : {
        message:
          result.issue?.message ?? 'Some items may not have been changed.',
        title: result.issue?.title ?? 'Could not undo',
      };

/**
 * The acknowledgment of a bulk copy or move, wherever it ran (Files' selection,
 * a finished Drive import): where the items went, `Open <folder>` unless the
 * view already shows it, and `Undo`, which reports through `onUndone`.
 */
export const buildBulkPlacementAcknowledgment = ({
  onUndone,
  outcome,
  showOpen,
  undoPlacement,
}: {
  onUndone: (acknowledgment: BulkAcknowledgment) => void;
  outcome: FilesBulkPlacementOutcome;
  showOpen: boolean;
  undoPlacement: (placed: PlacedNodes) => Promise<BulkOperationResult>;
}): BulkAcknowledgment => {
  const { destinationFolderId, destinationName, mode, result } = outcome;
  const { placed } = result;

  return {
    ...getBulkPlacementAcknowledgment({
      destinationName,
      mode,
      placedCount: result.placedCount,
      skippedCount: result.skippedCount,
    }),
    action: showOpen
      ? { folderId: destinationFolderId, label: `Open ${destinationName}` }
      : undefined,
    undo:
      placed && result.placedCount > 0
        ? {
            label: UNDO_LABEL,
            run: async () => {
              onUndone(getBulkUndoAcknowledgment(await undoPlacement(placed)));
            },
          }
        : undefined,
  };
};
