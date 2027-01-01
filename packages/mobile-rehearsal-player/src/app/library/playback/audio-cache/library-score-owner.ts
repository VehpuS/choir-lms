// A kept score file names who needs it: the Drive file ids of kept tracks, and
// for sheet music saved in the library, its record under this prefix. The file
// goes when its last owner does (sheet-music-library design 12).
const LIBRARY_SCORE_OWNER_PREFIX = 'library-sheet-music:';

export const toLibraryScoreOwnerId = (sheetMusicId: string): string =>
  `${LIBRARY_SCORE_OWNER_PREFIX}${sheetMusicId}`;

export const isLibraryScoreOwnerId = (ownerId: string): boolean =>
  ownerId.startsWith(LIBRARY_SCORE_OWNER_PREFIX);
