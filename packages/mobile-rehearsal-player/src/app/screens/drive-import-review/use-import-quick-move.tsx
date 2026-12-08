import { useMemo, useState } from 'react';

import type { BulkAcknowledgment } from '../../library/selection/bulk-playback-run';
import { getBulkPlacementAcknowledgment } from '../../library/selection/files-bulk-copy';
import { describeBulkDestinationEyebrow } from '../../library/selection/files-bulk-destination-picker-model';
import { useFilesBulkPlacement } from '../../library/selection/use-files-bulk-placement';
import { getDriveImportTopLevelItems } from '../../library/saved-rehearsal-library/drive-import-top-level-items';
import type { DriveImportControllerState } from '../../library/saved-rehearsal-library/use-drive-import-controller';
import type { UseLibraryFilesResult } from '../../library/saved-rehearsal-library/use-library-files';

const MOVE_MODE = 'move';

export type ImportQuickMoveAction = { label: string; onPress: () => void };

/**
 * `Move N items…` on a finished Drive import (unified-folder-browser 5.4): the
 * folders and tracks the import put at its destination's top level move as a
 * Files bulk move does (folders keep their contents; conflicts get the same
 * review). The action goes once they have left the destination, and the
 * completion then says where they went.
 */
export const useImportQuickMove = ({
  driveImportState,
  files,
}: {
  driveImportState: DriveImportControllerState;
  files: UseLibraryFilesResult;
}) => {
  const completed =
    driveImportState.status === 'completed' ? driveImportState : null;
  // Kept with the import it reports on, so a later import starts without it.
  const [acknowledgment, setAcknowledgment] = useState<{
    forResult: unknown;
    value: BulkAcknowledgment;
  } | null>(null);
  const { tree } = files;
  const items = useMemo(
    () =>
      completed
        ? getDriveImportTopLevelItems({
            outcomes: completed.result.outcomes,
            plan: completed.plan,
            tree,
          })
        : [],
    [completed, tree],
  );
  const placement = useFilesBulkPlacement({
    files,
    onPlaced: ({ destinationName, mode, result }) => {
      setAcknowledgment({
        forResult: completed?.result,
        value: getBulkPlacementAcknowledgment({
          destinationName,
          mode,
          placedCount: result.placedCount,
          skippedCount: result.skippedCount,
        }),
      });
    },
  });
  const moveAction: ImportQuickMoveAction | undefined =
    items.length > 0
      ? {
          label: `${describeBulkDestinationEyebrow(MOVE_MODE, items.length)}…`,
          onPress: () => placement.start(MOVE_MODE, items),
        }
      : undefined;

  return {
    acknowledgment:
      completed && acknowledgment?.forResult === completed.result
        ? acknowledgment.value
        : null,
    moveAction,
    nodes: placement.nodes,
  };
};
