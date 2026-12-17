import { createDriveAudioSource } from '@org/audio-library-models';
import type { DriveUploadedFile } from '@org/google-drive';

import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';
import { getFileExtension } from './device-track-file-model';
import type {
  AcceptedDeviceTrack,
  DeviceTrackFolderTarget,
} from './device-track-flow-model';

/**
 * The library track for a file just saved to Drive: a Drive track like any
 * other, named after the file without its extension, in the folder it went to.
 */
export const createDeviceTrackSource = ({
  file,
  now = new Date(),
  target,
  uploaded,
}: {
  file: AcceptedDeviceTrack;
  now?: Date;
  target?: DeviceTrackFolderTarget;
  uploaded: DriveUploadedFile;
}): DriveLibrarySource => {
  const extension = getFileExtension(uploaded.name);
  const name =
    extension && uploaded.name.length > extension.length + 1
      ? uploaded.name.slice(0, -(extension.length + 1))
      : uploaded.name;

  return {
    ...createDriveAudioSource({
      availability: { status: 'available' },
      createdAt: now.toISOString(),
      driveFileId: uploaded.id,
      extension,
      mimeType: uploaded.mimeType ?? file.mimeType,
      modifiedTime: now.toISOString(),
      name,
      sizeBytes: file.file.size,
    }),
    ...(target ? { locationLabel: target.folderName } : {}),
  };
};
