import { useEffect, useState } from 'react';

import type { useGoogleDriveAuthorization } from '../../auth/google-drive/hooks/use-authorization';
import type { DriveLibrarySource } from '../drive/utils/drive-library-view-model';
import { DeviceTrackSheet } from './components/device-track-sheet';
import { createDeviceTrackSource } from './device-track-source';
import {
  subscribeToDeviceTrackRequests,
  type DeviceTrackRequest,
} from './device-track-requests';

type DeviceTrackHostProps = {
  authorization: Pick<
    ReturnType<typeof useGoogleDriveAuthorization>,
    'authState' | 'hasWriteAccess' | 'isBusy' | 'startAuthorization'
  >;
  library: {
    saveSource: (
      source: DriveLibrarySource,
      parentFolderId?: string,
    ) => Promise<boolean>;
  };
};

/**
 * Opens `Add from this device` when the Files create menu asks for it, and
 * files the saved Drive file as a track in the folder the menu was opened in.
 */
export const DeviceTrackHost = ({
  authorization,
  library,
}: DeviceTrackHostProps) => {
  const [request, setRequest] = useState<DeviceTrackRequest | null>(null);

  useEffect(() => subscribeToDeviceTrackRequests(setRequest), []);

  if (!request) {
    return null;
  }

  return (
    <DeviceTrackSheet
      accessToken={authorization.authState.accessToken}
      destinationLabel={request.folderName}
      hasWriteAccess={authorization.hasWriteAccess}
      isAuthorizing={authorization.isBusy}
      onClose={() => setRequest(null)}
      onReconnectDrive={authorization.startAuthorization}
      onStartAuthorization={authorization.startAuthorization}
      onUploaded={({ file, target, uploaded }) =>
        library.saveSource(
          createDeviceTrackSource({ file, target, uploaded }),
          request.folderId,
        )
      }
    />
  );
};
