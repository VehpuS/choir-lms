import type { DriveDiscoveryResult } from '@org/google-drive';
import { useEffect, useState } from 'react';

import type { DriveImportController } from '../../library/saved-rehearsal-library/use-drive-import-controller';
import type { DriveImportMode } from '../../library/saved-rehearsal-library/drive-import-planner';
import {
  hasFolderInSelection,
  resolveDriveImportReviewMode,
} from './drive-import-review-model';

const SELECTION_KEY_SEPARATOR = '|';

type UseDriveImportReviewStateOptions = {
  /** The folder Files staged for this import; the destination starts there. */
  initialDestinationFolderId?: string | null;
  driveImport: DriveImportController;
  rootFolderId: string | null;
  selectedResults: readonly DriveDiscoveryResult[];
};

export const useDriveImportReviewState = (
  options: UseDriveImportReviewStateOptions,
) => {
  const hasFolderSelection = hasFolderInSelection(options.selectedResults);
  const [destinationFolderId, setDestinationFolderId] = useState<string | null>(
    options.initialDestinationFolderId ?? options.rootFolderId,
  );
  const [selectedMode, setSelectedMode] = useState<DriveImportMode | null>(
    null,
  );
  // The basket can shrink inside the review, which changes the plan.
  const selectionKey = options.selectedResults
    .map(({ id }) => id)
    .join(SELECTION_KEY_SEPARATOR);
  const resolvedMode = resolveDriveImportReviewMode({
    hasFolderSelection,
    selectedMode,
  });

  useEffect(() => {
    if (destinationFolderId === null && options.rootFolderId !== null) {
      setDestinationFolderId(options.rootFolderId);
    }
  }, [destinationFolderId, options.rootFolderId]);

  useEffect(() => {
    if (destinationFolderId === null) {
      return;
    }

    void options.driveImport.plan({
      destinationFolderId,
      mode: resolvedMode,
      selection: options.selectedResults,
    });
  }, [destinationFolderId, resolvedMode, selectionKey]);

  return {
    destinationFolderId,
    hasFolderSelection,
    mode: resolvedMode,
    selectDestinationFolder: setDestinationFolderId,
    selectMode: setSelectedMode,
  };
};
