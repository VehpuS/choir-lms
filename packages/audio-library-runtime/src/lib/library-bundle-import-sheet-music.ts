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
  const knownByLocation = new Map(
    options.existing.map(({ id, source }) => [
      sheetMusicLocationKey(source.location),
      { id, label: source.label },
    ]),
  );
  const ids = new Map<string, string>();
  /** What each score is called once imported: a reused one keeps its own name. */
  const labels = new Map<string, string>();
  /** The reused ones whose name here is not the bundle's. */
  const renamedIds = new Set<string>();
  /** What this import owns; on a retry some of it is already written. */
  const owned: LibrarySheetMusic[] = [];

  for (const saved of bundleSheetMusic) {
    const importedId = `sheet-music:${importKey}:${saved.id}`;
    const key = sheetMusicLocationKey(saved.source.location);
    const known = knownByLocation.get(key);

    ids.set(saved.id, known?.id ?? importedId);
    labels.set(saved.id, known?.label ?? saved.source.label);

    if (known && known.label !== saved.source.label) {
      renamedIds.add(saved.id);
    }

    if (known === undefined || known.id === importedId) {
      knownByLocation.set(
        key,
        known ?? { id: importedId, label: saved.source.label },
      );
      owned.push({
        ...saved,
        id: importedId,
        source: { ...saved.source, id: importedId },
        importedFrom,
      });
    }
  }

  return { ids, labels, owned, renamedIds };
};
