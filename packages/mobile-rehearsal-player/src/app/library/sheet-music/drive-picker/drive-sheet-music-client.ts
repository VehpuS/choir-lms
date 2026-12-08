import {
  browseDriveSheetMusic,
  searchDriveSheetMusic,
  type DriveSheetMusicFile,
  type DriveSheetMusicListing,
} from '@org/google-drive';

import type {
  DriveFolderSourceClient,
  DriveFolderSourceListing,
} from '../../drive/drive-folder-source';
import { SHEET_MUSIC_FORMAT_LABELS } from '../format-labels';

/** The Drive calls the sheet music picker makes; specs swap in fakes. */
export type DriveSheetMusicCalls = {
  browse: typeof browseDriveSheetMusic;
  search: typeof searchDriveSheetMusic;
};

const DRIVE_SHEET_MUSIC_CALLS: DriveSheetMusicCalls = {
  browse: browseDriveSheetMusic,
  search: searchDriveSheetMusic,
};

// Drive already leaves out files the app cannot read; each row says its format.
const toSourceListing = (
  listing: DriveSheetMusicListing,
): DriveFolderSourceListing<DriveSheetMusicFile> => ({
  folders: listing.folders,
  isIncomplete: listing.isIncomplete,
  items: listing.files.map((file) => ({
    id: file.id,
    item: file,
    meta: [SHEET_MUSIC_FORMAT_LABELS[file.format]],
    name: file.name,
  })),
});

/**
 * Google Drive for the sheet music picker: folders and the score files in
 * them, and a search by name inside the folder shown or across Drive.
 */
export const createDriveSheetMusicClient = (
  calls: DriveSheetMusicCalls = DRIVE_SHEET_MUSIC_CALLS,
): DriveFolderSourceClient<DriveSheetMusicFile> => ({
  async browse({ accessToken, location, onProgress, signal }) {
    return toSourceListing(
      await calls.browse({
        accessToken,
        location,
        onProgress:
          onProgress && ((partial) => onProgress(toSourceListing(partial))),
        signal,
      }),
    );
  },
  async search({ accessToken, location, onProgress, query, signal }) {
    return toSourceListing(
      await calls.search({
        accessToken,
        location,
        onProgress:
          onProgress && ((partial) => onProgress(toSourceListing(partial))),
        query,
        signal,
      }),
    );
  },
});
