import type { LibraryBundle } from '@org/audio-library-models';

import type { BundleLibraryAccess } from './bundle-service-types';

/**
 * What became of a bundle's marks on sheet music: `none` when it holds none,
 * `unsupported` where this device can't keep them.
 */
export type MarksRestoreOutcome =
  | { status: 'done'; leftOut: number }
  | { status: 'failed' | 'none' | 'unsupported' };

type MarksDependencies = { library: Pick<BundleLibraryAccess, 'marks'> };

const NO_MARKS: MarksRestoreOutcome = { status: 'none' };

const settle = async (
  { library: { marks } }: MarksDependencies,
  store: () => Promise<{ leftOut: number }>,
): Promise<MarksRestoreOutcome> => {
  if (!marks.supported()) {
    return { status: 'unsupported' };
  }

  try {
    return { status: 'done', ...(await store()) };
  } catch {
    return { status: 'failed' };
  }
};

/** Adds a bundle's marks to those on this device. */
export const addMarks = async (
  deps: MarksDependencies,
  { sheetMusicMarks = [] }: Pick<LibraryBundle, 'sheetMusicMarks'>,
): Promise<MarksRestoreOutcome> =>
  sheetMusicMarks.length > 0
    ? settle(deps, () => deps.library.marks.merge(sheetMusicMarks))
    : NO_MARKS;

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
    ? settle(deps, async () => {
        await deps.library.marks.replaceAll(sheetMusicMarks);

        return { leftOut: 0 };
      })
    : NO_MARKS;
