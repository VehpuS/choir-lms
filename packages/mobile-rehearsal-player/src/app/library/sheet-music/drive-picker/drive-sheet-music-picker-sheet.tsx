import type { SheetMusicSource } from '@org/audio-library-models';
import type { DriveSheetMusicFile } from '@org/google-drive';
import { useMemo } from 'react';

import { FolderItemPickerSheet } from '../../components/folder-browser';
import {
  createDriveFolderSource,
  type DriveFolderSourceClient,
} from '../../drive/drive-folder-source';
import {
  describeAlreadyAdded,
  findDuplicateSheetMusic,
} from '../manager/model';
import { createDriveSheetMusicClient } from './drive-sheet-music-client';
import {
  DRIVE_EMPTY_FOLDER_MESSAGE,
  DRIVE_PICK_FAILED_MESSAGE,
  DRIVE_PICKER_NOTE,
} from './model';

type DriveSheetMusicPickerSheetProps = {
  /** Words the refusal of a file already in `existingSources`. */
  describeDuplicate?: (existing: SheetMusicSource) => string;
  /** The track's sources, so a file it already has is refused. */
  existingSources: readonly SheetMusicSource[];
  /** The current Drive token, or undefined when Drive is not connected. */
  accessToken: string | undefined;
  /** Specs swap the Drive calls; the app uses the real ones. */
  client?: DriveFolderSourceClient<DriveSheetMusicFile>;
  onClose: () => void;
  /** Adds the file; false when it could not be saved, which the sheet says. */
  onPick: (file: DriveSheetMusicFile) => Promise<boolean>;
  onReconnectDrive: () => void;
};

const LIST_EVERY_FILE = () => true;

/**
 * Chooses a sheet music file from Google Drive (task 4.6): the shared item
 * picker over My Drive and Shared with you, folder by folder or by a name
 * search. A file the track already has is refused with why; files the app
 * cannot read are hidden, and the sheet says so.
 */
export const DriveSheetMusicPickerSheet = ({
  describeDuplicate = describeAlreadyAdded,
  existingSources,
  accessToken,
  client,
  onClose,
  onPick,
  onReconnectDrive,
}: DriveSheetMusicPickerSheetProps) => {
  const source = useMemo(
    () =>
      createDriveFolderSource({
        accessToken,
        client: client ?? createDriveSheetMusicClient(),
      }),
    [accessToken, client],
  );

  return (
    <FolderItemPickerSheet
      accept={(file) => {
        const duplicate = findDuplicateSheetMusic(existingSources, {
          fileId: file.id,
          kind: 'drive',
          name: file.name,
        });

        return duplicate ? { reason: describeDuplicate(duplicate) } : true;
      }}
      emptyMessage={DRIVE_EMPTY_FOLDER_MESSAGE}
      eyebrow="Sheet music"
      hiddenItemsNote={DRIVE_PICKER_NOTE}
      isListed={LIST_EVERY_FILE}
      isVisible
      itemIcon="sheet-music-outline"
      onClose={onClose}
      onPick={async (file) =>
        (await onPick(file).catch(() => false))
          ? undefined
          : { reason: DRIVE_PICK_FAILED_MESSAGE }
      }
      onReconnect={onReconnectDrive}
      rootEyebrow="Google Drive"
      searchEverywhereLabel="all of Drive"
      source={source}
      title="Choose from Google Drive"
    />
  );
};
