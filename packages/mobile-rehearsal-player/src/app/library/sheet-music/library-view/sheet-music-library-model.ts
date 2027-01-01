import {
  sheetMusicLocationKey,
  type CompositeTrack,
  type DriveAudioSource,
  type LibrarySheetMusic,
  type SheetMusicSource,
} from '@org/audio-library-models';

import type { SavedSourceSortState } from '../../components/saved-rehearsal-library-section/browse-source-group-model';
import { SHEET_MUSIC_FORMAT_LABELS } from '../format-labels';
import {
  describeSavedSheetMusic,
  type LibraryFilesPlacement,
} from '../saved/saved-sheet-music-folder';
import { isViewableSource } from '../viewer/model';

/**
 * The Library `Sheet music` view (sheet-music-library design 5): the library's
 * own scores, then the ones only tracks and composites link, each file once
 * however many of them use it. Pure; the view and the stores sit around it.
 */

export const SHEET_MUSIC_EMPTY_TITLE = 'No sheet music yet';
export const SHEET_MUSIC_EMPTY_MESSAGE =
  'Add a score with “+”, or from a track’s “Sheet music”. It opens with the piano and pitch detection, no track needed.';
export const SAVED_SECTION_TITLE = 'In your library';
export const TRACK_ONLY_SECTION_TITLE = 'Only on tracks';
const META_SEPARATOR = ' · ';

/** A track or composite whose own list links the file. */
export type SheetMusicOwner = {
  kind: 'composite' | 'track';
  id: string;
  name: string;
  /** The owner's record of the file, with its own label and settings. */
  source: SheetMusicSource;
};

export type SheetMusicLibraryRow = {
  /** The file's location, the same on every record of it. */
  key: string;
  name: string;
  meta: string;
  /** Opens outside the app: a page or a file the viewer cannot draw. */
  isExternal: boolean;
  owners: readonly SheetMusicOwner[];
  source: SheetMusicSource;
  /** The library's record; absent for a file only tracks link. */
  saved?: LibrarySheetMusic;
};

export type SheetMusicLibrary = {
  saved: SheetMusicLibraryRow[];
  trackOnly: SheetMusicLibraryRow[];
};

type SheetMusicLibraryInput = {
  composites: readonly Pick<CompositeTrack, 'id' | 'name' | 'sheetMusic'>[];
  placement: LibraryFilesPlacement;
  saved: readonly LibrarySheetMusic[];
  tracks: readonly Pick<DriveAudioSource, 'id' | 'name' | 'sheetMusic'>[];
};

const normalize = (text: string) => text.trim().toLocaleLowerCase();

const pluralize = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

/** `2 tracks`, `1 composite`, or `2 tracks, 1 composite`. */
const countOwners = (owners: readonly SheetMusicOwner[]): string => {
  const tracks = owners.filter(({ kind }) => kind === 'track').length;
  const composites = owners.length - tracks;

  return [
    tracks > 0 ? pluralize(tracks, 'track') : undefined,
    composites > 0 ? pluralize(composites, 'composite') : undefined,
  ]
    .filter((part) => part !== undefined)
    .join(', ');
};

const joinMeta = (parts: readonly (string | undefined)[]) =>
  parts.filter((part) => part).join(META_SEPARATOR);

/** Who links each file, by location. An owner that links it twice counts once. */
const groupOwnersByLocation = ({
  composites,
  tracks,
}: Pick<SheetMusicLibraryInput, 'composites' | 'tracks'>): Map<
  string,
  SheetMusicOwner[]
> => {
  const owners = new Map<string, SheetMusicOwner[]>();
  const collect = (
    kind: SheetMusicOwner['kind'],
    records: readonly {
      id: string;
      name: string;
      sheetMusic?: readonly SheetMusicSource[];
    }[],
  ) => {
    records.forEach(({ id, name, sheetMusic = [] }) => {
      sheetMusic.forEach((source) => {
        const key = sheetMusicLocationKey(source.location);
        const known = owners.get(key) ?? [];

        if (!known.some((owner) => owner.id === id && owner.kind === kind)) {
          owners.set(key, [...known, { kind, id, name, source }]);
        }
      });
    });
  };

  collect('track', tracks);
  collect('composite', composites);

  return owners;
};

/** Every file once: saved ones first, and the rest under their first owner's settings. */
export const buildSheetMusicLibrary = (
  input: SheetMusicLibraryInput,
): SheetMusicLibrary => {
  const owners = groupOwnersByLocation(input);
  const saved = input.saved.map((entry): SheetMusicLibraryRow => {
    const key = sheetMusicLocationKey(entry.source.location);
    const rowOwners = owners.get(key) ?? [];

    owners.delete(key);

    return {
      key,
      name: entry.source.label,
      meta: joinMeta([
        describeSavedSheetMusic(entry, input.placement),
        rowOwners.length > 0 ? `On ${countOwners(rowOwners)}` : undefined,
      ]),
      isExternal: !isViewableSource(entry.source),
      owners: rowOwners,
      saved: entry,
      source: entry.source,
    };
  });
  const trackOnly = [...owners].flatMap(
    ([key, rowOwners]): SheetMusicLibraryRow[] => {
      const [first] = rowOwners;

      return first
        ? [
            {
              key,
              name: first.source.label,
              meta: joinMeta([
                SHEET_MUSIC_FORMAT_LABELS[first.source.format],
                rowOwners.length === 1
                  ? first.name
                  : `On ${countOwners(rowOwners)}`,
              ]),
              isExternal: !isViewableSource(first.source),
              owners: rowOwners,
              source: first.source,
            },
          ]
        : [];
    },
  );

  return { saved, trackOnly };
};

/** A row matches by its name, its folder or format, or the name of any track it is on. */
const matchesQuery = (row: SheetMusicLibraryRow, query: string | null) => {
  const needle = normalize(query ?? '');

  return (
    needle === '' ||
    [
      row.name,
      row.meta,
      ...row.owners.flatMap(({ name, source }) => [name, source.label]),
    ].some((text) => normalize(text).includes(needle))
  );
};

const compareByName = (
  left: SheetMusicLibraryRow,
  right: SheetMusicLibraryRow,
) => left.name.localeCompare(right.name, undefined, { sensitivity: 'base' });

const sortRows = (
  rows: readonly SheetMusicLibraryRow[],
  { direction, field }: SavedSourceSortState,
): SheetMusicLibraryRow[] => {
  const sign = direction === 'asc' ? 1 : -1;

  return [...rows].sort((left, right) => {
    const byDate =
      field === 'date'
        ? left.source.addedAt.localeCompare(right.source.addedAt)
        : 0;

    return byDate === 0 && field === 'date'
      ? compareByName(left, right)
      : (byDate || compareByName(left, right)) * sign;
  });
};

/** The rows the view shows for the Library's search and sort. */
export const selectSheetMusicRows = (
  library: SheetMusicLibrary,
  options: { query: string | null; sort: SavedSourceSortState },
): SheetMusicLibrary => {
  const select = (rows: readonly SheetMusicLibraryRow[]) =>
    sortRows(
      rows.filter((row) => matchesQuery(row, options.query)),
      options.sort,
    );

  return { saved: select(library.saved), trackOnly: select(library.trackOnly) };
};

/** What a search that matches nothing says, so the area is not left blank. */
export const resolveSheetMusicNoResultsMessage = (
  query: string | null,
  { saved, trackOnly }: SheetMusicLibrary,
): string | null => {
  const trimmed = query?.trim();

  return trimmed && saved.length + trackOnly.length === 0
    ? `No sheet music matches “${trimmed}”.`
    : null;
};
