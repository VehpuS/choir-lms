import { useState } from 'react';

import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import { DriveSaveFolderPickerSheet } from '../../drive/save-folder-picker/drive-save-folder-picker-sheet';
import {
  useDeviceTrackUpload,
  type DeviceTrackDependencies,
  type DeviceTrackUploaded,
} from '../use-device-track-upload';
import { DeviceTrackPanel } from './device-track-panel';

export const DEVICE_TRACK_EYEBROW = 'Add from this device';

type DeviceTrackSheetProps = {
  accessToken: string | undefined;
  dependencies?: DeviceTrackDependencies;
  destinationLabel: string;
  hasWriteAccess: boolean;
  isAuthorizing: boolean;
  onClose: () => void;
  onReconnectDrive: () => void;
  onUploaded: (result: DeviceTrackUploaded) => Promise<boolean>;
  /** Starts Google sign-in again with the write permission (from a tap). */
  onStartAuthorization: () => void;
};

/**
 * Adds an audio file from this device as a track: the file is saved to a Drive
 * folder the user picks, then added to the library like any Drive track
 * (external-music-sources Decision 1). The folder step is the Drive folder
 * picker; every other step is the panel.
 */
export const DeviceTrackSheet = ({
  accessToken,
  dependencies,
  destinationLabel,
  hasWriteAccess,
  isAuthorizing,
  onClose,
  onReconnectDrive,
  onStartAuthorization,
  onUploaded,
}: DeviceTrackSheetProps) => {
  const flow = useDeviceTrackUpload({
    accessToken,
    dependencies,
    onUploaded,
  });
  const [hasAskedForPermission, setHasAskedForPermission] = useState(false);

  if (flow.state.step === 'folder' && hasWriteAccess) {
    // The last folder a track was saved to, then My Drive.
    return (
      <DriveSaveFolderPickerSheet
        accessToken={accessToken}
        eyebrow={DEVICE_TRACK_EYEBROW}
        onCancel={flow.changeFile}
        onChoose={flow.chooseFolder}
        onReconnectDrive={onReconnectDrive}
        recentPurpose="drive-upload-track"
      />
    );
  }

  return (
    <BottomSheetSurface
      eyebrow={DEVICE_TRACK_EYEBROW}
      isVisible={true}
      onClose={() => {
        flow.cancelUpload();
        onClose();
      }}
      title="Save to Drive and add"
    >
      <DeviceTrackPanel
        destinationLabel={destinationLabel}
        hasAskedForPermission={hasAskedForPermission}
        hasWriteAccess={hasWriteAccess}
        isAuthorizing={isAuthorizing}
        onAllowSaving={() => {
          setHasAskedForPermission(true);
          onStartAuthorization();
        }}
        onCancelUpload={flow.cancelUpload}
        onChangeFolder={flow.changeFolder}
        onChooseFile={() => {
          void flow.chooseFile();
        }}
        onClose={onClose}
        onRetry={flow.retry}
        state={flow.state}
      />
    </BottomSheetSurface>
  );
};
