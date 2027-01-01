import type { DriveSourceLocation } from './drive-source-location.js';
import type { ImportedFrom } from './imported-from.ts';
import type { ItemIntro } from './item-intro.ts';
import type { OriginalRecordingLink } from './original-recording-link.ts';
import type { PlaybackShaping } from './playback-shaping.js';
import type { SourceAvailability } from './source-availability.js';
import type { SourceLyrics } from './source-lyrics.js';
import type { SheetMusicSource } from './source-sheet-music.js';
import type { TrackMarker } from './track-markers.js';
import {
  clampToCompositeLength,
  isCompositeSource,
} from './composite-source-kind.ts';

/**
 * Marks a saved track as an adjusted track (design Decision 5): a copy of
 * `sourceRef`'s audio that plays with its own speed and pitch transform. It
 * keeps the source's `driveFileId` so playback needs nothing new, but has no
 * Drive provenance of its own, so the import planner never reuses it.
 */
export type SourceAdjustment = {
  /** The id of the saved (non-adjusted) track this one is adjusted from. */
  sourceRef: string;
  /**
   * That track's name, kept so rows can name it without a lookup (as a loop
   * keeps `sourceName`); repaired from the saved track when the library reads.
   */
  sourceName: string;
  transform: PlaybackShaping;
};

export type DriveAudioSource = {
  id: string;
  provider: 'google-drive';
  driveFileId: string;
  name: string;
  mimeType: string;
  extension?: string;
  durationMs?: number;
  sizeBytes?: number;
  modifiedTime?: string;
  webViewLink?: string;
  iconLink?: string;
  tags?: string[];
  tagAddedAt?: Record<string, string>;
  /** One plain-text body of lyrics; loops and adjusted tracks read their owner's. */
  lyrics?: SourceLyrics;
  /** Links to score or part files; loops and adjusted tracks read their owner's. */
  sheetMusic?: SheetMusicSource[];
  /** Named points in the audio, in position order; loops and adjusted tracks read their owner's. */
  markers?: TrackMarker[];
  /** Links to the original recording; loops and adjusted tracks read their owner's. */
  originalLinks?: OriginalRecordingLink[];
  /**
   * Set on a YouTube track (external-music-sources Decision 5): the video it
   * plays in YouTube's own player. Such a track has no Drive file.
   */
  youtubeVideoId?: string;
  /**
   * What plays before the track when it starts from its beginning; an
   * adjusted track without one plays its parent track's.
   */
  intro?: ItemIntro;
  sourceLocation?: DriveSourceLocation;
  adjustment?: SourceAdjustment;
  importedFrom?: ImportedFrom;
  /**
   * Who owned the Drive file when it was shared in a bundle; the access guide
   * groups files that need access by this.
   */
  owner?: { name?: string; email?: string };
  createdAt: string;
  availability: SourceAvailability;
};

export type PlayableRange = {
  startMs: number;
  endMs: number | null;
};

/** A composite is a playable item of its own; a recording stays a track item with `recordingId`. */
export type PlayableItemKind = 'track' | 'loop' | 'composite';

export type PlayableItem = {
  id: string;
  kind: PlayableItemKind;
  title: string;
  sourceId: string;
  source: DriveAudioSource;
  range: PlayableRange;
  loopId?: string;
  playlistId?: string;
  playlistEntryId?: string;
  description?: string;
  /** The item's own speed and pitch (an adjusted track or loop). */
  transform?: PlaybackShaping;
  /**
   * Set when the item plays a recording over its track in the context it was
   * made in; range, speed and pitch are then fixed to the recording's.
   */
  recordingId?: string;
};

export type NamedLoop = {
  id: string;
  name: string;
  sourceId: string;
  sourceName: string;
  /**
   * What `sourceId` names: absent for a saved track, `composite` for a
   * composite, whose range is then in composite time (composite-loops-and-markers).
   */
  ownerKind?: 'composite';
  tags?: string[];
  tagAddedAt?: Record<string, string>;
  startMs: number;
  endMs: number;
  /** Present on an adjusted loop: the loop plays with this speed and pitch. */
  transform?: PlaybackShaping;
  /** The loop's own intro; a loop never inherits its track's. */
  intro?: ItemIntro;
  importedFrom?: ImportedFrom;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
};

export type NamedLoopParentTrack = {
  id: string;
  name: string;
};

export type PlaylistEntry = {
  id: string;
  playlistId: string;
  sortIndex: number;
  kind: PlayableItemKind;
  sourceId: string;
  loopId?: string;
  /**
   * Set when the entry plays a recording over its track in the context it was
   * made in (rehearsal-recording design Decision 16). `kind`, `sourceId` and
   * `loopId` then describe where it was made, for code that does not know
   * about recordings.
   */
  recordingId?: string;
  title: string;
  description?: string;
  createdAt: string;
};

export type PlaylistEntryInput = Omit<
  PlaylistEntry,
  'playlistId' | 'sortIndex'
> & {
  playlistId?: string;
  sortIndex?: number;
};

export type Playlist = {
  id: string;
  name: string;
  tags?: string[];
  tagAddedAt?: Record<string, string>;
  items: PlaylistEntry[];
  importedFrom?: ImportedFrom;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
};

/**
 * A composite is a file like a track, loop or playlist (composite-tracks 7.4),
 * and so is saved sheet music (sheet-music-library), which is not playable.
 */
export type RehearsalLibraryEntityKind =
  | PlayableItemKind
  | 'playlist'
  | 'sheet-music';

export type RehearsalLibraryFolderNode = {
  id: string;
  name: string;
  parentFolderId: string | null;
  tags?: string[];
  tagAddedAt?: Record<string, string>;
  importedFrom?: ImportedFrom;
  createdAt: string;
};

export type RehearsalLibraryFileLinkNode = {
  id: string;
  parentFolderId: string;
  entityKind: RehearsalLibraryEntityKind;
  entityId: string;
  visibleName?: string;
};

export type RehearsalLibraryFileTree = {
  version: 1;
  rootFolderId: string;
  folders: RehearsalLibraryFolderNode[];
  fileLinks: RehearsalLibraryFileLinkNode[];
};

export type RehearsalQueueMode = 'ordered' | 'shuffle';

export type RepeatMode = 'off' | 'one' | 'all';

export type LoopValidationResult = {
  isValid: boolean;
  error?: string;
  normalizedStartMs: number;
  normalizedEndMs: number;
};

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const isStringArray = (value: unknown): value is string[] => {
  return (
    Array.isArray(value) && value.every((item) => typeof item === 'string')
  );
};

const isStringRecord = (value: unknown): value is Record<string, string> => {
  return (
    isRecord(value) &&
    Object.values(value).every((entry) => typeof entry === 'string')
  );
};

const clampToDuration = (value: number, durationMs?: number) => {
  if (durationMs === undefined) {
    return value;
  }

  return Math.min(value, durationMs);
};

export const createDriveAudioSource = (
  source: Omit<DriveAudioSource, 'id' | 'provider' | 'createdAt'> & {
    createdAt?: string;
  },
): DriveAudioSource => {
  return {
    ...source,
    id: `drive:${source.driveFileId}`,
    provider: 'google-drive',
    createdAt: source.createdAt ?? new Date().toISOString(),
  };
};

export const updateSourceAvailability = (
  source: DriveAudioSource,
  availability: SourceAvailability,
): DriveAudioSource => {
  return {
    ...source,
    availability,
  };
};

export const isSourcePlayable = (source: DriveAudioSource) => {
  return source.availability.status === 'available';
};

export const isNamedLoop = (value: unknown): value is NamedLoop => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.sourceId === 'string' &&
    typeof value.sourceName === 'string' &&
    (value.ownerKind === undefined || value.ownerKind === 'composite') &&
    (value.tags === undefined || isStringArray(value.tags)) &&
    (value.tagAddedAt === undefined || isStringRecord(value.tagAddedAt)) &&
    (value.transform === undefined || isRecord(value.transform)) &&
    (value.intro === undefined || isRecord(value.intro)) &&
    typeof value.startMs === 'number' &&
    typeof value.endMs === 'number' &&
    typeof value.ownerId === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
};

export const resolveNamedLoopParentTrack = (
  loop: Pick<NamedLoop, 'sourceId' | 'sourceName'>,
): NamedLoopParentTrack => {
  return {
    id: loop.sourceId,
    name: loop.sourceName,
  };
};

export const validateLoopRange = (
  startMs: number,
  endMs: number,
  durationMs?: number,
): LoopValidationResult => {
  const normalizedStartMs = clampToDuration(Math.max(0, startMs), durationMs);
  const normalizedEndMs = clampToDuration(Math.max(0, endMs), durationMs);

  if (
    !Number.isFinite(normalizedStartMs) ||
    !Number.isFinite(normalizedEndMs)
  ) {
    return {
      isValid: false,
      error: 'Loop markers must be finite numbers.',
      normalizedStartMs,
      normalizedEndMs,
    };
  }

  if (normalizedEndMs <= normalizedStartMs) {
    return {
      isValid: false,
      error: 'Loop end must be after the loop start.',
      normalizedStartMs,
      normalizedEndMs,
    };
  }

  return {
    isValid: true,
    normalizedStartMs,
    normalizedEndMs,
  };
};

export const createTrackPlayableItem = (
  source: DriveAudioSource,
  playlistId?: string,
  playlistEntryId?: string,
): PlayableItem => {
  return {
    id: `track:${source.id}`,
    kind: 'track',
    title: source.name,
    sourceId: source.id,
    source,
    range: {
      startMs: 0,
      endMs: source.durationMs ?? null,
    },
    playlistId,
    ...(playlistEntryId ? { playlistEntryId } : {}),
    ...(source.adjustment ? { transform: source.adjustment.transform } : {}),
    description: 'Full track',
  };
};

export const createLoopPlayableItem = (
  loop: NamedLoop,
  source: DriveAudioSource,
  playlistId?: string,
  playlistEntryId?: string,
): PlayableItem => {
  const parentTrack = resolveNamedLoopParentTrack(loop);
  // A composite can get shorter after its loops were made; the range is read
  // inside its current length (composite-loops-and-markers 3.2).
  const lengthMs = isCompositeSource(source) ? source.durationMs : undefined;

  return {
    id: `loop:${loop.id}`,
    kind: 'loop',
    title: loop.name,
    sourceId: parentTrack.id,
    source,
    range: {
      startMs: clampToCompositeLength(loop.startMs, lengthMs),
      endMs: clampToCompositeLength(loop.endMs, lengthMs),
    },
    loopId: loop.id,
    playlistId,
    ...(playlistEntryId ? { playlistEntryId } : {}),
    ...(loop.transform ? { transform: loop.transform } : {}),
    description: `${parentTrack.name} loop`,
  };
};
