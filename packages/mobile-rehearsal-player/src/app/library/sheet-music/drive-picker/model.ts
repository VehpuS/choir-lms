import type { DriveSheetMusicFile } from '@org/google-drive';

import { suggestLabelFromFileName } from '../manager/model';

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
