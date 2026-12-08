import { useEffect, useMemo, useRef, useState } from 'react';

import {
  createLibraryFilesSuccessFeedback,
  type LibraryFilesSuccessFeedback,
} from '../../library/components/saved-rehearsal-library-section/library-files-success-feedback';
import type { BulkAcknowledgment } from '../../library/selection/bulk-playback-run';
import { describeBulkDestinationEyebrow } from '../../library/selection/files-bulk-destination-picker-model';
import { buildBulkPlacementAcknowledgment } from '../../library/selection/files-bulk-placement-acknowledgment';
import { useFilesBulkPlacement } from '../../library/selection/use-files-bulk-placement';
import {
  getDriveImportTopLevelIds,
  mergeDriveImportTopLevelIds,
  selectDriveImportTopLevelItems,
  type DriveImportTopLevelIds,
} from '../../library/saved-rehearsal-library/drive-import-top-level-items';
import type { DriveImportControllerState } from '../../library/saved-rehearsal-library/use-drive-import-controller';
import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';

const MOVE_MODE = 'move';
// A new import (which always stops at its review) or a dismissed review starts
// over; a retry (preparing, executing, then completed again) keeps what the
// earlier runs created.
const RESET_STATUSES = new Set<DriveImportControllerState['status']>([
  'idle',
  'review',
]);

export type ImportQuickMoveAction = { label: string; onPress: () => void };

/**
 * `Move N items…` on a finished Drive import (unified-folder-browser 5.4, F.6):
 * the folders and tracks every run of the import put at its destination's top
 * level move as a Files bulk move does (folders keep their contents; conflicts
 * get the same review), and the completion then acknowledges it as Files does,
 * with `Open <folder>` and `Undo`. The action goes once the items have left
 * the destination, and comes back after an `Undo`.
 */
export const useImportQuickMove = ({
  driveImportState,
  files,
}: {
  driveImportState: DriveImportControllerState;
  files: UseLibraryFilesResult;
}) => {
  const [topLevelIds, setTopLevelIds] = useState<DriveImportTopLevelIds | null>(
    null,
  );
  const [feedback, setFeedback] = useState<LibraryFilesSuccessFeedback | null>(
    null,
  );
  const countedResult = useRef<unknown>(null);

  useEffect(() => {
    if (RESET_STATUSES.has(driveImportState.status)) {
      countedResult.current = null;
      setTopLevelIds(null);
      setFeedback(null);
      return;
    }

    if (
      driveImportState.status !== 'completed' ||
      driveImportState.result === countedResult.current
    ) {
      return;
    }

    countedResult.current = driveImportState.result;
    const runIds = getDriveImportTopLevelIds({
      outcomes: driveImportState.result.outcomes,
      plan: driveImportState.plan,
    });

    setTopLevelIds((earlier) => mergeDriveImportTopLevelIds(earlier, runIds));
  }, [driveImportState]);

  const { tree } = files;
  const items = useMemo(
    () => selectDriveImportTopLevelItems(topLevelIds, tree),
    [topLevelIds, tree],
  );
  const acknowledge = (acknowledgment: BulkAcknowledgment) =>
    setFeedback(createLibraryFilesSuccessFeedback(acknowledgment));
  const placement = useFilesBulkPlacement({
    files,
    onPlaced: (outcome) => {
      acknowledge(
        buildBulkPlacementAcknowledgment({
          onUndone: acknowledge,
          outcome,
          showOpen: true,
          undoPlacement: files.bulk.undoPlacement,
        }),
      );
    },
  });
  const moveAction: ImportQuickMoveAction | undefined =
    driveImportState.status === 'completed' && items.length > 0
      ? {
          label: `${describeBulkDestinationEyebrow(MOVE_MODE, items.length)}…`,
          onPress: () => placement.start(MOVE_MODE, items),
        }
      : undefined;

  return {
    dismissFeedback: () => setFeedback(null),
    feedback,
    moveAction,
    nodes: placement.nodes,
  };
};
