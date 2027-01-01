import type {
  LibrarySheetMusic,
  RehearsalLibraryFileLinkNode,
  RehearsalLibraryFolderNode,
} from '@org/audio-library-models';

import { SHEET_MUSIC_FORMAT_LABELS } from '../format-labels';

const LIBRARY_ROOT_NAME = 'Library';

/** The part of the Files tree that says where a saved score is kept. */
export type LibraryFilesPlacement = {
  fileLinks: readonly RehearsalLibraryFileLinkNode[];
  folders: readonly RehearsalLibraryFolderNode[];
};

/** The name of the library folder a saved score is in; `Library` at the top. */
export const findSavedSheetMusicFolderName = (
  sheetMusicId: string,
  { fileLinks, folders }: LibraryFilesPlacement,
): string | undefined => {
  const link = fileLinks.find(
    ({ entityId, entityKind }) =>
      entityKind === 'sheet-music' && entityId === sheetMusicId,
  );
  const folder = folders.find(({ id }) => id === link?.parentFolderId);

  return folder?.parentFolderId === null ? LIBRARY_ROOT_NAME : folder?.name;
};

/** `MusicXML · Spring concert`: what a saved score is and where it is kept. */
export const describeSavedSheetMusic = (
  { id, source }: LibrarySheetMusic,
  placement: LibraryFilesPlacement,
): string =>
  [
    SHEET_MUSIC_FORMAT_LABELS[source.format],
    findSavedSheetMusicFolderName(id, placement),
  ]
    .filter((part) => part !== undefined)
    .join(' · ');
