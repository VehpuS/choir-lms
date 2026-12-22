import { useMemo, useRef } from 'react';

import { FolderPickerSheet } from '../../components/folder-browser';
import { blockDriveRoot } from '../../components/folder-browser/model/destination-rules';
import type { RecentDestinationPurpose } from '../../components/folder-browser/model/recent-destinations-store';
import {
  createDriveFolderSource,
  type DriveFolderSourceClient,
} from '../drive-folder-source';
import { createDriveSaveFolderClient } from './drive-save-folder-client';
import {
  toDriveFolderBrowserPath,
  type DriveSaveFolder,
} from './drive-save-folder-path';

export const DRIVE_SAVE_FOLDER_PICKER_TITLE = 'Choose a Drive folder';
const DRIVE_SAVE_FOLDER_NOTE =
  'The file is added to the folder you choose here. You can pick any folder you can add files to.';
const BLOCK_SHARED_ROOT = blockDriveRoot('shared');

/** The folder chosen; `folderName` is shown back in the save or export step. */
export type DriveSaveFolderTarget = { folderId: string; folderName: string };

type DriveSaveFolderPickerSheetProps = {
  accessToken: string | undefined;
  /** Specs and scenarios swap the Drive calls; the app uses the real ones. */
  client?: DriveFolderSourceClient<never>;
  eyebrow: string;
  /** Where to open first (a track's own folder); the last destination otherwise. */
  initialFolder?: DriveSaveFolder;
  /** Back out without choosing. */
  onCancel: () => void;
  onChoose: (target: DriveSaveFolderTarget) => void;
  onReconnectDrive: () => void;
  /** Sheet music saves, exports and device tracks remember apart. */
  recentPurpose: Extract<
    RecentDestinationPurpose,
    'drive-export' | 'drive-save' | 'drive-upload-track'
  >;
};

/**
 * The Drive folder a file is saved or exported into (task 4.5): the shared
 * folder picker over My Drive and Shared with you, folders only, with
 * `New folder`, and `Save here` refused at the Shared root itself.
 */
export const DriveSaveFolderPickerSheet = ({
  accessToken,
  client,
  eyebrow,
  initialFolder,
  onCancel,
  onChoose,
  onReconnectDrive,
  recentPurpose,
}: DriveSaveFolderPickerSheetProps) => {
  const source = useMemo(
    () =>
      createDriveFolderSource({
        accessToken,
        client: client ?? createDriveSaveFolderClient(),
      }),
    [accessToken, client],
  );
  const initialPath = useMemo(
    () => (initialFolder ? toDriveFolderBrowserPath(initialFolder) : undefined),
    [initialFolder],
  );
  // The sheet closes itself after a choice; only a close without one cancels.
  const hasChosen = useRef(false);

  return (
    <FolderPickerSheet
      eyebrow={eyebrow}
      footerNote={DRIVE_SAVE_FOLDER_NOTE}
      initialPath={initialPath}
      isVisible
      onChoose={(folder) => {
        hasChosen.current = true;
        onChoose({ folderId: folder.id, folderName: folder.name });

        return { status: 'done' };
      }}
      onClose={() => {
        if (!hasChosen.current) {
          onCancel();
        }
      }}
      onReconnect={onReconnectDrive}
      recentPurpose={recentPurpose}
      rootEyebrow="Google Drive"
      rule={BLOCK_SHARED_ROOT}
      searchEverywhereLabel="all of Drive"
      source={source}
      title={DRIVE_SAVE_FOLDER_PICKER_TITLE}
      verb="Save"
    />
  );
};
