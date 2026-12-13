import type { DriveDiscoveredAudioSource } from '@org/google-drive';
import { useState } from 'react';

import {
  saveDiscoveredDriveSource,
  type SaveDiscoveredDriveSourceOptions,
} from './save-discovered-drive-source';

type DriveSaveToOptions = Omit<
  SaveDiscoveredDriveSourceOptions,
  'consumePendingFolderId' | 'getPendingFolderId' | 'source'
>;

/**
 * `Save to…` on an Add row (unified-folder-browser 5.3): which Drive track is
 * waiting for a library folder, and the save into it, through the same path
 * as saving into the Files folder Add was opened from.
 */
export const useDriveSaveTo = (options: DriveSaveToOptions) => {
  const [source, setSource] = useState<DriveDiscoveredAudioSource | null>(null);

  return {
    close: () => setSource(null),
    open: (next: DriveDiscoveredAudioSource) => setSource(next),
    save: (folderId: string): Promise<boolean> =>
      source
        ? saveDiscoveredDriveSource({
            ...options,
            consumePendingFolderId: () => undefined,
            getPendingFolderId: () => folderId,
            source,
          })
        : Promise.resolve(false),
    source,
  };
};

export type DriveSaveTo = ReturnType<typeof useDriveSaveTo>;
