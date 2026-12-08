import {
  browseDriveSheetMusic,
  ensureDriveFolder,
  searchDriveFolders,
  type DriveBrowseLocation,
} from '@org/google-drive';

import type { DriveFolderSourceClient } from '../drive-folder-source';

/** The Drive calls the save picker makes: browse, search and make folders. */
export type DriveSaveFolderCalls = {
  browse: typeof browseDriveSheetMusic;
  ensureFolder: typeof ensureDriveFolder;
  searchFolders: typeof searchDriveFolders;
};

const DRIVE_SAVE_FOLDER_CALLS: DriveSaveFolderCalls = {
  browse: browseDriveSheetMusic,
  ensureFolder: ensureDriveFolder,
  searchFolders: searchDriveFolders,
};

/**
 * A folders-only Drive client for the save picker. Browsing reuses the sheet
 * music listing and drops its files; search finds folders by name, each with
 * its path; `New folder` finds or makes the folder (`ensureDriveFolder`), so a
 * folder of that name already there is reused.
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
  async search({ accessToken, location, onProgress, query, signal }) {
    const listing = await calls.searchFolders({
      accessToken,
      location,
      onProgress:
        onProgress &&
        ((partial) =>
          onProgress({
            folders: partial.folders,
            isIncomplete: partial.isIncomplete,
            items: [],
          })),
      query,
      signal,
    });

    return { ...listing, items: [] };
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
