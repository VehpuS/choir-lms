import type { SheetMusicSource } from '@org/audio-library-models';
import { useState } from 'react';

import { BottomSheetSurface } from '../../components/bottom-sheet-surface';
import type { DriveSaveFolder } from '../../drive/save-folder-picker/drive-save-folder-path';
import { DriveSaveFolderPickerSheet } from '../../drive/save-folder-picker/drive-save-folder-picker-sheet';
import { resolveExternalUrl } from '../viewer/model';
import { SaveFlowPanel } from './save-flow-panel';
import type { SaveLinkOutcome } from './save-flow-model';
import {
  useSaveToDrive,
  type SaveToDriveDependencies,
  type SavedDriveFileResult,
} from './use-save-to-drive';

type SaveToDriveSheetProps = {
  accessToken: string | undefined;
  dependencies?: SaveToDriveDependencies;
  hasWriteAccess: boolean;
  isAuthorizing: boolean;
  onClose: () => void;
  onOpenExternal: (url: string) => void;
  onReconnectDrive: () => void;
  /** Swaps the link for the saved file, or adds it; says what happened. */
  onSaved: (file: SavedDriveFileResult) => Promise<SaveLinkOutcome>;
  /** Starts Google sign-in again with the write permission (from a tap). */
  onStartAuthorization: () => void;
  /** The link being saved, or undefined to save a file from the device. */
  source?: SheetMusicSource;
  /** The track's own Drive folder, where the folder step opens first. */
  trackFolder?: DriveSaveFolder;
};

/**
 * Saves a sheet music file to the user's Drive: `Open the link`, `Choose the
 * downloaded file`, a destination folder, then the upload with a cancel. The
 * folder step is the Drive folder picker; every other step is the panel.
 */
export const SaveToDriveSheet = ({
  accessToken,
  dependencies,
  hasWriteAccess,
  isAuthorizing,
  onClose,
  onOpenExternal,
  onReconnectDrive,
  onSaved,
  onStartAuthorization,
  source,
  trackFolder,
}: SaveToDriveSheetProps) => {
  const flow = useSaveToDrive({
    accessToken,
    dependencies,
    mode: source ? 'link' : 'device',
    onSaved,
  });
  const [hasAskedForPermission, setHasAskedForPermission] = useState(false);

  if (flow.state.step === 'folder' && hasWriteAccess) {
    // The track's own folder first (the likeliest home for its score), then
    // the last folder saved to, then My Drive.
    return (
      <DriveSaveFolderPickerSheet
        accessToken={accessToken}
        eyebrow="Save to Drive"
        initialFolder={trackFolder}
        onCancel={flow.changeFile}
        onChoose={flow.chooseFolder}
        onReconnectDrive={onReconnectDrive}
        recentPurpose="drive-save"
      />
    );
  }

  return (
    <BottomSheetSurface
      eyebrow="Sheet music"
      isVisible={true}
      onClose={onClose}
      title="Save to Drive"
    >
      <SaveFlowPanel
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
        onOpenLink={() => {
          if (source) {
            onOpenExternal(resolveExternalUrl(source));
            flow.markLinkOpened();
          }
        }}
        onRetry={flow.retry}
        state={flow.state}
      />
    </BottomSheetSurface>
  );
};
