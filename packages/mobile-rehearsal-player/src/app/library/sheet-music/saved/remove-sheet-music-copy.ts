import type { LibrarySheetMusic } from '@org/audio-library-models';

/** The one confirmation for taking saved sheet music out of the library. */
export const buildRemoveSheetMusicConfirmation = (
  sheetMusic: Pick<LibrarySheetMusic, 'source'>,
) => ({
  confirmLabel: 'Remove from library',
  message: `“${sheetMusic.source.label}” leaves your library. The file itself is not deleted, and tracks that use it keep their own link.`,
  title: 'Remove sheet music?',
});
