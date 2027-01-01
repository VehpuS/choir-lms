import type { LibraryBundle } from '@org/audio-library-models';

import type { BundleLibraryAccess } from './bundle-service-types';

/** What became of a bundle's marks on sheet music; `none` when it holds none. */
export type MarksRestoreOutcome = 'none' | 'done' | 'failed';

type MarksDependencies = { library: Pick<BundleLibraryAccess, 'marks'> };

const settle = (work: Promise<void>): Promise<MarksRestoreOutcome> =>
  work.then(
    () => 'done',
    () => 'failed',
  );

/** Adds a bundle's marks to those on this device. */
export const addMarks = async (
  deps: MarksDependencies,
  { sheetMusicMarks = [] }: Pick<LibraryBundle, 'sheetMusicMarks'>,
): Promise<MarksRestoreOutcome> =>
  sheetMusicMarks.length > 0
    ? settle(deps.library.marks.merge(sheetMusicMarks))
    : 'none';

/**
 * Puts a backup's marks in place of those on this device. A backup from before
 * marks existed has no list, and then the marks here stay: it can't say that
 * there were none.
 */
export const replaceMarks = async (
  deps: MarksDependencies,
  { sheetMusicMarks }: Pick<LibraryBundle, 'sheetMusicMarks'>,
): Promise<MarksRestoreOutcome> =>
  sheetMusicMarks
    ? settle(deps.library.marks.replaceAll(sheetMusicMarks))
    : 'none';
