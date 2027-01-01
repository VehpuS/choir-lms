import { detectSheetMusicFormat } from '@org/audio-library-models';
import type { DriveSheetMusicFile } from '@org/google-drive';

import { suggestLabelFromFileName } from '../manager/model';

export const DRIVE_PICK_FAILED_MESSAGE =
  'The sheet music could not be added. Try again.';
export const DRIVE_PICKER_NOTE =
  'Only PDF, MusicXML, MIDI, and MuseScore files are shown.';
export const DRIVE_EMPTY_FOLDER_MESSAGE =
  'No sheet music in this folder. Open a folder or search by name.';

/** What the manager adds for a chosen Drive file. */
export const createDriveAddition = (file: DriveSheetMusicFile) => {
  return {
    format: file.format,
    label: suggestLabelFromFileName(file.name),
    location: { fileId: file.id, kind: 'drive' as const, name: file.name },
  };
};

export type DriveAddition = ReturnType<typeof createDriveAddition>;

/** What is added for a file just uploaded from this device; null for one the app cannot use. */
export const createUploadedAddition = (file: {
  fileId: string;
  name: string;
}): DriveAddition | null => {
  const format = detectSheetMusicFormat({ name: file.name });

  return format === 'refused' || format === 'link'
    ? null
    : createDriveAddition({
        format,
        id: file.fileId,
        mimeType: '',
        name: file.name,
      });
};
