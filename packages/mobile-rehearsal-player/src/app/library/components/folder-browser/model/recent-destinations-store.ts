import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  MY_DRIVE_ROOT_LOCATION,
  SHARED_FOLDERS_ROOT_LOCATION,
} from '@org/google-drive';

import type { FolderBrowserLocation } from './navigation';

/**
 * What a picker is choosing a folder for. Pickers with the same purpose share
 * their recent destinations: Move, Copy and quick move all use `library-move`.
 * Saving sheet music and exporting recordings or composites keep separate Drive
 * lists, as they did before (design Decision 6), and so do audio files added
 * from the device (external-music-sources Decision 1).
 */
export type RecentDestinationPurpose =
  | 'drive-export'
  | 'drive-save'
  | 'drive-upload-track'
  | 'library-import'
  | 'library-move';

/** A chosen folder as its full path from a root, so the picker can reopen it. */
export type RecentDestination = {
  path: readonly [FolderBrowserLocation, ...FolderBrowserLocation[]];
};

export const MAX_RECENT_DESTINATIONS = 5;

export const getRecentDestinationFolder = (
  destination: RecentDestination,
): FolderBrowserLocation => destination.path[destination.path.length - 1];

/** Puts a destination first, drops an older entry for the same folder, keeps five. */
export const addRecentDestination = (
  destinations: readonly RecentDestination[],
  destination: RecentDestination,
): RecentDestination[] => {
  const folderId = getRecentDestinationFolder(destination).id;

  return [
    destination,
    ...destinations.filter(
      (entry) => getRecentDestinationFolder(entry).id !== folderId,
    ),
  ].slice(0, MAX_RECENT_DESTINATIONS);
};

/** Drops destinations whose folder no longer exists (deleted, or access lost). */
export const pruneRecentDestinations = (
  destinations: readonly RecentDestination[],
  folderExists: (folderId: string) => boolean,
): RecentDestination[] => {
  return destinations.filter((entry) =>
    folderExists(getRecentDestinationFolder(entry).id),
  );
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const parseLocation = (value: unknown): FolderBrowserLocation | null => {
  return isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.rootId === 'string'
    ? { id: value.id, name: value.name, rootId: value.rootId }
    : null;
};

// A path with a bad segment is dropped whole: reopening at part of it would
// land in the wrong folder.
const parseDestination = (value: unknown): RecentDestination | null => {
  if (!isRecord(value) || !Array.isArray(value.path)) {
    return null;
  }

  const locations = value.path.map(parseLocation);
  const [first, ...rest] = locations;

  if (!first || rest.some((location) => location === null)) {
    return null;
  }

  return { path: [first, ...(rest as FolderBrowserLocation[])] };
};

/** Reads a stored list, keeping the readable entries (newest first, five at most). */
export const parseRecentDestinations = (
  value: unknown,
): RecentDestination[] => {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map(parseDestination)
    .filter((entry): entry is RecentDestination => entry !== null)
    .slice(0, MAX_RECENT_DESTINATIONS);
};

/**
 * The single remembered Drive folder that the old `save-folder-storage.ts` kept
 * (`{ rootKind, path: [{ id, name }] }`, path below the root), as a recent
 * destination with its root in front.
 */
export const convertLegacyDriveSaveFolder = (
  value: unknown,
): RecentDestination | null => {
  if (
    !isRecord(value) ||
    (value.rootKind !== 'my-drive' && value.rootKind !== 'shared') ||
    !Array.isArray(value.path)
  ) {
    return null;
  }

  const root =
    value.rootKind === 'shared'
      ? SHARED_FOLDERS_ROOT_LOCATION
      : MY_DRIVE_ROOT_LOCATION;
  const segments = value.path.map((segment: unknown) =>
    isRecord(segment) &&
    typeof segment.id === 'string' &&
    typeof segment.name === 'string'
      ? { id: segment.id, name: segment.name, rootId: root.id }
      : null,
  );

  if (segments.some((segment) => segment === null)) {
    return null;
  }

  return {
    path: [
      { id: root.id, name: root.name, rootId: root.id },
      ...(segments as FolderBrowserLocation[]),
    ],
  };
};

export type RecentDestinationsStorage = Pick<
  typeof AsyncStorage,
  'getItem' | 'removeItem' | 'setItem'
>;

const KEY_PREFIX = 'choirlms.folder-browser.recent.';

export const getRecentDestinationsKey = (purpose: RecentDestinationPurpose) =>
  `${KEY_PREFIX}${purpose}`;

/** Where each Drive purpose kept its one remembered folder before. */
export const LEGACY_DRIVE_FOLDER_KEYS: Partial<
  Record<RecentDestinationPurpose, string>
> = {
  'drive-export': 'choirlms.recording-export.folder',
  'drive-save': 'choirlms.sheet-music.save-folder',
};

const readJson = async (
  storage: RecentDestinationsStorage,
  key: string,
): Promise<unknown> => {
  const stored = await storage.getItem(key);

  return stored === null ? null : JSON.parse(stored);
};

// The first read for a Drive purpose with no list yet carries the old single
// folder over, then removes the old key so it is not carried over twice.
const migrateLegacyFolder = async (
  purpose: RecentDestinationPurpose,
  storage: RecentDestinationsStorage,
): Promise<RecentDestination[]> => {
  const legacyKey = LEGACY_DRIVE_FOLDER_KEYS[purpose];

  if (!legacyKey) {
    return [];
  }

  const legacy = convertLegacyDriveSaveFolder(
    await readJson(storage, legacyKey),
  );
  const destinations = legacy ? [legacy] : [];

  if (legacy) {
    await storage.setItem(
      getRecentDestinationsKey(purpose),
      JSON.stringify(destinations),
    );
  }

  await storage.removeItem(legacyKey);

  return destinations;
};

/** The recent destinations for a purpose; empty when none or unreadable. */
export const restoreRecentDestinations = async (
  purpose: RecentDestinationPurpose,
  storage: RecentDestinationsStorage = AsyncStorage,
): Promise<RecentDestination[]> => {
  try {
    const stored = await storage.getItem(getRecentDestinationsKey(purpose));

    return stored === null
      ? await migrateLegacyFolder(purpose, storage)
      : parseRecentDestinations(JSON.parse(stored));
  } catch {
    return [];
  }
};

/** Records a chosen folder first in its purpose's list and returns the new list. */
export const rememberRecentDestination = async (
  purpose: RecentDestinationPurpose,
  destination: RecentDestination,
  storage: RecentDestinationsStorage = AsyncStorage,
): Promise<RecentDestination[]> => {
  const next = addRecentDestination(
    await restoreRecentDestinations(purpose, storage),
    destination,
  );

  try {
    await storage.setItem(
      getRecentDestinationsKey(purpose),
      JSON.stringify(next),
    );
  } catch {
    // The choice still applies for this session.
  }

  return next;
};

/** Saves a pruned list, so a deleted folder stops being offered on later visits too. */
export const persistRecentDestinations = async (
  purpose: RecentDestinationPurpose,
  destinations: readonly RecentDestination[],
  storage: RecentDestinationsStorage = AsyncStorage,
): Promise<void> => {
  try {
    await storage.setItem(
      getRecentDestinationsKey(purpose),
      JSON.stringify(destinations),
    );
  } catch {
    // The pruned list still applies for this session.
  }
};
