import type { FolderPickerChooseResult } from '../../components/folder-browser/model/folder-picker-flow';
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

const COPY_FAILED_ISSUE = {
  message: 'The sheet music could not be saved to your library. Try again.',
  title: 'Not copied',
};

/**
 * What the folder picker does after a copy. It closes, unless nothing was
 * saved or the folder could not take the copy: it says that itself, since not
 * every surface that copies has a place for a note.
 */
export const toCopyChoice = (
  result: SaveSheetMusicResult,
  folder: { id: string; name: string },
): FolderPickerChooseResult => {
  if (result.status === 'failed') {
    return { issue: COPY_FAILED_ISSUE, status: 'issue' };
  }

  return result.status === 'saved' && !result.isInFolder
    ? {
        issue: toSavedNote(result, folder),
        recovery: { label: 'Done', run: async () => ({ status: 'done' }) },
        status: 'issue',
      }
    : { status: 'done' };
};
