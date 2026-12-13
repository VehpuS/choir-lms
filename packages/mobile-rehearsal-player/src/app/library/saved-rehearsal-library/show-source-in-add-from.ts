import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';

/**
 * `Show in Add` that remembers where it was chosen. From a Files row, saves
 * made in Add go into that row's folder, as they do after
 * `Add tracks from Drive`. From a view with no folder (Tracks, tag detail,
 * search), any folder an earlier trip to Add left behind is cleared, so saves
 * go where a plain visit to Add would put them.
 */
export const createShowSourceInAddFrom =
  (options: {
    clearPendingFolderId: () => void;
    showSourceInAdd: (source: DriveLibrarySource) => void;
    stageFolder: (folderId: string) => void;
  }) =>
  (source: DriveLibrarySource, fromFolderId?: string | null) => {
    if (fromFolderId) {
      options.stageFolder(fromFolderId);
    } else {
      options.clearPendingFolderId();
    }

    options.showSourceInAdd(source);
  };
