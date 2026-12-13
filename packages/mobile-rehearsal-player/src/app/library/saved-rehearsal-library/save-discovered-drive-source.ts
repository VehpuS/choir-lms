import type { DriveDiscoveredAudioSource } from '@org/google-drive';

export type SaveDiscoveredDriveSourceOptions = {
  /** Clears the folder Add was opened from, once a save has used it. */
  consumePendingFolderId: () => void;
  /** The library folder to save into, if any (Add opened from Files, `Save to…`). */
  getPendingFolderId: () => string | null;
  rootFolderId: string | null;
  saveSource: (
    source: DriveDiscoveredAudioSource,
    parentFolderId?: string,
  ) => Promise<boolean>;
  source: DriveDiscoveredAudioSource;
};

/**
 * Saves a Drive track from Add. With a folder other than the root it is saved
 * straight into that folder, so it is filed there only and not also at the
 * root. The pending folder is used up only by a save that succeeds.
 */
export const saveDiscoveredDriveSource = async (
  options: SaveDiscoveredDriveSourceOptions,
) => {
  const pendingFolderId = options.getPendingFolderId();
  const parentFolderId =
    pendingFolderId && pendingFolderId !== options.rootFolderId
      ? pendingFolderId
      : undefined;
  const didSave = await options.saveSource(options.source, parentFolderId);

  if (didSave) {
    options.consumePendingFolderId();
  }

  return didSave;
};
