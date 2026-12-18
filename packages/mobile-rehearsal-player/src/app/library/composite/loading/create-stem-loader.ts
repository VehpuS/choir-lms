import type { CompositeStem } from '@org/audio-library-models';

import { prepareStem } from '../prepared/prepare-stem';
import type { DecodedStem } from '../prepared/prepare-stem-signal';
import type {
  PreparedStemKey,
  PreparedStemStore,
} from '../prepared/prepared-stem-types';
import type { LoadStem } from './composite-stem-loader';

/** What the loader needs to know about a stem's library track. */
export type StemTrack = {
  id: string;
  /** The Drive content version; without one a prepared stem is never reused. */
  version?: string;
};

type MaybePromise<Value> = Value | Promise<Value>;

export type StemLoaderDependencies<Track extends StemTrack> = {
  compositeId: string;
  stems: readonly Pick<CompositeStem, 'id' | 'trackId' | 'recording'>[];
  /** The library track for a stem, or undefined when it was deleted. */
  getTrack: (trackId: string) => Track | undefined;
  /**
   * The source of a stem that plays a recording, or undefined when the
   * recording was deleted. Without it a recording stem is always missing.
   */
  getRecording?: (recordingId: string) => MaybePromise<Track | undefined>;
  store: Pick<PreparedStemStore, 'has' | 'open' | 'begin'>;
  /** The track's audio through the normal path: caches, offline store, then Drive. */
  fetchBlob: (track: Track, signal: AbortSignal) => Promise<Blob>;
  decode: (blob: Blob, signal: AbortSignal) => Promise<DecodedStem>;
  /** The audio context's rate; stems are stored at it. */
  targetSampleRate: number;
};

/** A stem whose track or recording is gone: flagged missing, the rest play. */
export class StemMissingError extends Error {
  constructor(readonly stemId: string) {
    super('This stem’s track or recording is no longer here.');
    this.name = 'StemMissingError';
  }
}

const UNVERSIONED = 'unversioned';
/** The share of a stem's progress that is the download; the rest is preparing. */
const DOWNLOAD_SHARE = 0.6;
const FULL_PROGRESS = 1;

/**
 * A recording's prepared content version: its audio never changes after it is
 * saved, so the id alone keys it.
 */
export const recordingStemVersion = (recordingId: string) =>
  `recording:${recordingId}`;

/**
 * What a stem's prepared copy is keyed by, without checking that its source is
 * still there: the library track for a track stem, the recording for a
 * recording stem.
 */
export const stemContentSource = (
  stem: Pick<CompositeStem, 'trackId' | 'recording'>,
  getTrack: (
    trackId: string,
  ) => { id: string; modifiedTime?: string } | undefined,
): StemTrack | undefined => {
  if (stem.recording) {
    return {
      id: stem.recording.id,
      version: recordingStemVersion(stem.recording.id),
    };
  }

  const track = getTrack(stem.trackId);

  return track ? { id: track.id, version: track.modifiedTime } : undefined;
};

const resolveSource = async <Track extends StemTrack>(
  dependencies: Pick<
    StemLoaderDependencies<Track>,
    'getTrack' | 'getRecording'
  >,
  stem: Pick<CompositeStem, 'trackId' | 'recording'>,
): Promise<Track | undefined> => {
  if (stem.recording) {
    return dependencies.getRecording?.(stem.recording.id);
  }

  return dependencies.getTrack(stem.trackId);
};

export const preparedKeyFor = (
  compositeId: string,
  stemId: string,
  track: StemTrack,
  sampleRate?: number,
): PreparedStemKey => ({
  compositeId,
  stemId,
  contentVersion: track.version ?? UNVERSIONED,
  ...(sampleRate === undefined ? {} : { sampleRate }),
});

/**
 * Whether opening this composite has to prepare any stem: a stem whose track
 * or recording has no prepared copy at its current version. That is the `first time only`
 * case the playback screen explains; a track that is gone does not count (it
 * is flagged missing, not prepared).
 */
export const needsPreparing = async <Track extends StemTrack>(
  dependencies: Pick<
    StemLoaderDependencies<Track>,
    | 'compositeId'
    | 'stems'
    | 'getTrack'
    | 'getRecording'
    | 'store'
    | 'targetSampleRate'
  >,
): Promise<boolean> => {
  for (const stem of dependencies.stems) {
    const track = await resolveSource(dependencies, stem);

    if (!track) {
      continue;
    }

    const isPrepared =
      track.version !== undefined &&
      (await dependencies.store.has(
        preparedKeyFor(
          dependencies.compositeId,
          stem.id,
          track,
          dependencies.targetSampleRate,
        ),
      ));

    if (!isPrepared) {
      return true;
    }
  }

  return false;
};

/**
 * Loads one stem as a window reader (composite-tracks design Decisions 9 and
 * 10): a stem already prepared at the track's current version is simply
 * opened; otherwise its track is fetched, prepared into the store and then
 * opened, so playback reads every stem the same way whether it was prepared
 * just now or on an earlier day.
 */
export const createStemLoader = <Track extends StemTrack>(
  dependencies: StemLoaderDependencies<Track>,
): LoadStem => {
  return async ({ stemId, signal, onProgress }) => {
    const stem = dependencies.stems.find(
      (candidate) => candidate.id === stemId,
    );
    const track = stem ? await resolveSource(dependencies, stem) : undefined;

    if (!stem || !track) {
      throw new StemMissingError(stemId);
    }

    const key = preparedKeyFor(
      dependencies.compositeId,
      stemId,
      track,
      dependencies.targetSampleRate,
    );

    if (track.version !== undefined && (await dependencies.store.has(key))) {
      const prepared = await dependencies.store.open(key);

      if (prepared) {
        onProgress(FULL_PROGRESS);

        return prepared;
      }
    }

    const blob = await dependencies.fetchBlob(track, signal);

    onProgress(DOWNLOAD_SHARE);
    await prepareStem({
      store: dependencies.store as PreparedStemStore,
      key,
      targetSampleRate: dependencies.targetSampleRate,
      decode: (abortSignal) => dependencies.decode(blob, abortSignal ?? signal),
      signal,
      onProgress: (fraction) =>
        onProgress(
          DOWNLOAD_SHARE + fraction * (FULL_PROGRESS - DOWNLOAD_SHARE),
        ),
    });

    const reader = await dependencies.store.open(key);

    if (!reader) {
      throw new Error('The prepared stem could not be read back.');
    }

    return reader;
  };
};
