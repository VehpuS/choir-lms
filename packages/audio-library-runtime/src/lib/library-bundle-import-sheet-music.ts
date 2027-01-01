import {
  sheetMusicLocationKey,
  type ImportedFrom,
  type LibraryBundleSheetMusic,
  type LibrarySheetMusic,
} from '@org/audio-library-models';

/**
 * Plans an import's saved sheet music: one record per file, so a score the
 * library already has is reused and only linked into the import's folder
 * (sheet-music-library design 11).
 */
export const planImportedSheetMusic = (options: {
  bundleSheetMusic: readonly LibraryBundleSheetMusic[];
  existing: readonly LibrarySheetMusic[];
  importedFrom: ImportedFrom;
  importKey: string;
}) => {
  const { bundleSheetMusic, importedFrom, importKey } = options;
  const idByLocation = new Map(
    options.existing.map(({ id, source }) => [
      sheetMusicLocationKey(source.location),
      id,
    ]),
  );
  const ids = new Map<string, string>();
  /** What this import owns; on a retry some of it is already written. */
  const owned: LibrarySheetMusic[] = [];

  for (const saved of bundleSheetMusic) {
    const importedId = `sheet-music:${importKey}:${saved.id}`;
    const key = sheetMusicLocationKey(saved.source.location);
    const knownId = idByLocation.get(key);

    ids.set(saved.id, knownId ?? importedId);

    if (knownId === undefined || knownId === importedId) {
      idByLocation.set(key, importedId);
      owned.push({
        ...saved,
        id: importedId,
        source: { ...saved.source, id: importedId },
        importedFrom,
      });
    }
  }

  return { ids, owned };
};
