import { uniqBy } from 'es-toolkit';

import { parseImportedFrom, type ImportedFrom } from './imported-from.ts';
import {
  changeInSheetMusicList,
  createSheetMusicId,
  type SheetMusicAddition,
  type SheetMusicChange,
} from './source-sheet-music-list.ts';
import {
  createSheetMusicSource,
  parseSheetMusicSource,
  type SheetMusicLocation,
  type SheetMusicSource,
} from './source-sheet-music.ts';

/**
 * Sheet music saved as a library file of its own (sheet-music-library): a link
 * to one score, like the links a track holds, with its own label, part choice
 * and layout. It shares the source's id, so the viewer treats both the same.
 */
export type LibrarySheetMusic = {
  id: string;
  source: SheetMusicSource;
  importedFrom?: ImportedFrom;
  createdAt: string;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const wrapSource = (source: SheetMusicSource): LibrarySheetMusic => ({
  id: source.id,
  source,
  createdAt: source.addedAt,
});

/** Builds a saved score from an add flow; undefined when the link is unusable. */
export const createLibrarySheetMusic = (
  addition: SheetMusicAddition,
  options: { id?: string; createdAt?: string } = {},
): LibrarySheetMusic | undefined => {
  const source = createSheetMusicSource({
    ...addition,
    id: options.id ?? createSheetMusicId(),
    addedAt: options.createdAt ?? new Date().toISOString(),
  });

  return source ? wrapSource(source) : undefined;
};

/**
 * The library's own copy of a track's or composite's sheet music: same file,
 * label, parts and layout, under a new id, so either can change alone.
 */
export const copySheetMusicToLibrary = (
  source: SheetMusicSource,
  options: { id?: string; createdAt?: string } = {},
): LibrarySheetMusic =>
  wrapSource({
    ...source,
    id: options.id ?? createSheetMusicId(),
    addedAt: options.createdAt ?? new Date().toISOString(),
  });

/** Reads one stored record; `null` when it cannot be used. */
export const parseLibrarySheetMusic = (
  value: unknown,
): LibrarySheetMusic | null => {
  if (!isRecord(value)) {
    return null;
  }

  const source = parseSheetMusicSource(value.source);
  const importedFrom = parseImportedFrom(value.importedFrom);

  if (!source || typeof value.id !== 'string' || value.id.length === 0) {
    return null;
  }

  return {
    id: value.id,
    // One id for both, whatever a hand-written record says.
    source: { ...source, id: value.id },
    ...(importedFrom ? { importedFrom } : {}),
    createdAt:
      typeof value.createdAt === 'string' && value.createdAt.length > 0
        ? value.createdAt
        : source.addedAt,
  };
};

/** Reads a stored list: unusable records and repeated ids are dropped, the rest kept. */
export const parseLibrarySheetMusicList = (
  values: readonly unknown[],
): LibrarySheetMusic[] =>
  uniqBy(
    values.flatMap((value) => parseLibrarySheetMusic(value) ?? []),
    (sheetMusic) => sheetMusic.id,
  );

/** Applies a label, part or layout change under the same rules as a track's links. */
export const changeLibrarySheetMusic = (
  sheetMusic: LibrarySheetMusic,
  change: SheetMusicChange,
): LibrarySheetMusic => {
  const [source] = changeInSheetMusicList(
    [sheetMusic.source],
    sheetMusic.source.id,
    change,
  );

  return source ? { ...sheetMusic, source } : sheetMusic;
};

/** What makes two links the same file: the Drive file, or the web address. */
export const sheetMusicLocationKey = (location: SheetMusicLocation): string =>
  location.kind === 'drive'
    ? `drive:${location.fileId}`
    : `url:${location.url}`;

/** The saved score for the same file, whatever it is called. */
export const findLibrarySheetMusicByLocation = <
  Saved extends Pick<LibrarySheetMusic, 'source'>,
>(
  saved: readonly Saved[],
  location: SheetMusicLocation,
): Saved | undefined => {
  const key = sheetMusicLocationKey(location);

  return saved.find(
    ({ source }) => sheetMusicLocationKey(source.location) === key,
  );
};
