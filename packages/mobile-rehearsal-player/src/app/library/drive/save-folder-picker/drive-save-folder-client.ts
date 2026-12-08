import {
  browseDriveSheetMusic,
  ensureDriveFolder,
  type DriveBrowseLocation,
} from '@org/google-drive';

import type { DriveFolderSourceClient } from '../drive-folder-source';

/** The Drive calls the save picker makes: browse and make folders. */
export type DriveSaveFolderCalls = {
  browse: typeof browseDriveSheetMusic;
  ensureFolder: typeof ensureDriveFolder;
};

const DRIVE_SAVE_FOLDER_CALLS: DriveSaveFolderCalls = {
  browse: browseDriveSheetMusic,
  ensureFolder: ensureDriveFolder,
};

/**
 * A folders-only Drive client for the save picker. Browsing reuses the sheet
 * music listing and drops its files; `New folder` finds or makes the folder
 * (`ensureDriveFolder`), so a folder of that name already there is reused.
 * Drive has no folder search yet, so the picker offers none (see F.4).
 */
export const createDriveSaveFolderClient = (
  calls: DriveSaveFolderCalls = DRIVE_SAVE_FOLDER_CALLS,
): DriveFolderSourceClient<never> => ({
  async browse({ accessToken, location, onProgress, signal }) {
    const listing = await calls.browse({
      accessToken,
      location,
      onProgress:
        onProgress &&
        ((partial) => onProgress({ folders: partial.folders, items: [] })),
      signal,
    });

    return { folders: listing.folders, items: [] };
  },
  async createFolder({ accessToken, name, parent }) {
    const result = await calls.ensureFolder({
      accessToken,
      name,
      parentId: toParentId(parent),
    });

    if (result.status !== 'ready') {
      throw new Error(
        `Drive could not make the folder (${result.status === 'failed' ? result.reason : 'aborted'}).`,
      );
    }

    return result.folder;
  },
});

// My Drive's root location already carries Drive's `root` alias as its id.
const toParentId = (parent: DriveBrowseLocation) => parent.id;
