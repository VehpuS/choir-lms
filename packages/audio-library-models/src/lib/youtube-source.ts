import { getYouTubeWatchUrl, parseYouTubeLink } from './streaming-links.ts';
import type { DriveAudioSource } from './rehearsal-domain.ts';

/**
 * A YouTube video saved as a track (external-music-sources Decision 5). Like a
 * composite, it is a saved source marked by its type, so folders, tags, search,
 * playlists, the queue, loops, markers, lyrics, sheet music and bundles take it
 * with no new entity kind; it keeps the one provider value the stores and
 * parsers accept, and has no Drive file. Code that needs a Drive file asks
 * `isYouTubeSource` (or `getSourceCapabilities`) and skips it.
 */

export const YOUTUBE_MIME_TYPE = 'video/x-youtube';
export const YOUTUBE_SOURCE_ID_PREFIX = 'youtube:';
const NO_DRIVE_FILE_ID = '';
const SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:/i;

export const isYouTubeSource = (
  source: Pick<DriveAudioSource, 'mimeType'>,
): boolean => source.mimeType === YOUTUBE_MIME_TYPE;

export const getYouTubeSourceId = (videoId: string): string =>
  `${YOUTUBE_SOURCE_ID_PREFIX}${videoId}`;

/** The video a YouTube track plays, from its field or its id. */
export const getYouTubeVideoId = (
  source: Pick<DriveAudioSource, 'id' | 'mimeType' | 'youtubeVideoId'>,
): string | undefined => {
  if (!isYouTubeSource(source)) {
    return undefined;
  }

  if (source.youtubeVideoId) {
    return source.youtubeVideoId;
  }

  return source.id.startsWith(YOUTUBE_SOURCE_ID_PREFIX)
    ? source.id.slice(YOUTUBE_SOURCE_ID_PREFIX.length)
    : undefined;
};

/**
 * The video id of a pasted link that names one video (`youtu.be`, `watch`,
 * `shorts`, `embed`, `live`, `music.youtube.com`), or undefined.
 */
export const parseYouTubeVideoLink = (value: string): string | undefined => {
  const trimmed = value.trim();
  // A link copied from the address bar can lose its `https://`.
  const link = SCHEME_PATTERN.test(trimmed) ? trimmed : `https://${trimmed}`;

  return parseYouTubeLink(link)?.videoId;
};

export const createYouTubeSource = (options: {
  createdAt?: string;
  durationMs?: number;
  name: string;
  videoId: string;
}): DriveAudioSource => {
  const name = options.name.trim() || getYouTubeWatchUrl(options.videoId);

  return {
    id: getYouTubeSourceId(options.videoId),
    provider: 'google-drive',
    driveFileId: NO_DRIVE_FILE_ID,
    name,
    mimeType: YOUTUBE_MIME_TYPE,
    youtubeVideoId: options.videoId,
    webViewLink: getYouTubeWatchUrl(options.videoId),
    ...(options.durationMs !== undefined && options.durationMs > 0
      ? { durationMs: options.durationMs }
      : {}),
    createdAt: options.createdAt ?? new Date().toISOString(),
    availability: { status: 'available' },
  };
};

/** What a track can do, and why not where it cannot (Decision 8). */
export type SourceCapability =
  | 'composite'
  | 'intro'
  | 'keep-offline'
  | 'lock-screen'
  | 'pitch'
  | 'recording'
  | 'waveform';

export type SourceCapabilities = Readonly<
  Record<SourceCapability, { reason?: string; supported: boolean }>
>;

const SUPPORTED = { supported: true } as const;

const ALL_SUPPORTED: SourceCapabilities = {
  composite: SUPPORTED,
  intro: SUPPORTED,
  'keep-offline': SUPPORTED,
  'lock-screen': SUPPORTED,
  pitch: SUPPORTED,
  recording: SUPPORTED,
  waveform: SUPPORTED,
};

const unsupported = (reason: string) => ({ reason, supported: false });

export const YOUTUBE_CAPABILITIES: SourceCapabilities = {
  composite: unsupported(
    'YouTube videos cannot be stems: the app cannot reach their sound.',
  ),
  intro: unsupported(
    'Intros cannot be timed against YouTube’s player, so they do not play for YouTube tracks.',
  ),
  'keep-offline': unsupported(
    'YouTube does not allow saving videos, so this track needs a connection.',
  ),
  'lock-screen': unsupported(
    'YouTube only plays while its player is on screen, so it pauses when you leave it.',
  ),
  pitch: unsupported(
    'Pitch cannot be changed for YouTube tracks: the app cannot reach their sound.',
  ),
  recording: unsupported(
    'Recording over a YouTube track is not possible: the app cannot time it against the player.',
  ),
  waveform: unsupported('Waveform not available for YouTube'),
};

export const getSourceCapabilities = (
  source: Pick<DriveAudioSource, 'mimeType'>,
): SourceCapabilities =>
  isYouTubeSource(source) ? YOUTUBE_CAPABILITIES : ALL_SUPPORTED;
