import {
  restoreRecentDestinations,
  type RecentDestinationsStorage,
} from '../../components/folder-browser/model/recent-destinations-store';
import type { DriveSaveFolderTarget } from './drive-save-folder-picker-sheet';

/**
 * The folder the last recording or composite export went to, so a repeat
 * export starts there. The picker records it when chosen; this only reads it.
 */
export const restoreLastDriveExportFolder = async (
  storage?: RecentDestinationsStorage,
): Promise<DriveSaveFolderTarget | undefined> => {
  const [latest] = await restoreRecentDestinations('drive-export', storage);
  const folder = latest?.path.at(-1);

  return folder ? { folderId: folder.id, folderName: folder.name } : undefined;
};
