import type { LibrarySheetMusicNote } from './library-sheet-music-requests';
import type { SaveSheetMusicResult } from './saved-sheet-music-store';

/** Over the folder picker's actions: what a copy is, and what it never touches. */
export const describeCopyNote = (ownerName: string): string =>
  `${ownerName} keeps its own link. Renaming, moving or removing the library copy doesn’t change it.`;

export const describeSaveDestination = (folderName: string): string =>
  `Saves to ${folderName}. You can move it later.`;

/** What the library says once a save is done, with the folder to open. */
export const toSavedNote = (
  result: Extract<SaveSheetMusicResult, { status: 'exists' | 'saved' }>,
  folder: { id?: string; name: string },
): LibrarySheetMusicNote => {
  const { label } = result.saved.source;

  if (result.status === 'exists') {
    return {
      message: `Already in your library as ${label}.`,
      title: 'Nothing added',
    };
  }

  if (!result.isInFolder) {
    return {
      message: `${label} could not be put in ${folder.name}, so it is at the top of your library.`,
      title: 'Saved to your library',
    };
  }

  return {
    ...(folder.id === undefined
      ? {}
      : { action: { folderId: folder.id, label: 'View in folder' } }),
    message: `${label} was saved in ${folder.name}.`,
    title: 'Saved to your library',
  };
};
