/**
 * Recognises links to YouTube, YouTube Music and Spotify (external-music-sources
 * design Decisions 2 and 5). Hand-parsed rather than `new URL(...)`, like the
 * sheet music links: this package stays framework-agnostic and React Native's
 * URL implementation has been partial.
 */

export type StreamingService = 'youtube' | 'youtube-music' | 'spotify';

export type SpotifyEntityKind =
  | 'track'
  | 'album'
  | 'playlist'
  | 'episode'
  | 'show'
  | 'artist';

export type SplitLink = {
  scheme: string;
  host: string;
  pathname: string;
  query: string;
};

export type YouTubeLink = {
  service: 'youtube' | 'youtube-music';
  /** Present for a link to one video; absent for a channel or playlist page. */
  videoId?: string;
};

export type SpotifyLink = {
  service: 'spotify';
  entity: SpotifyEntityKind;
  id: string;
};

const LINK_PATTERN =
  /^(https?):\/\/([^/?#\s]+)([^?#\s]*)(?:\?([^#\s]*))?(?:#\S*)?$/i;
const URL_USERINFO_PATTERN = /^[^@]*@/;
const URL_PORT_PATTERN = /:\d*$/;
const YOUTUBE_VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOST_PATTERN =
  /^(?:www\.|m\.)?(?:youtube\.com|youtube-nocookie\.com)$/i;
const YOUTUBE_MUSIC_HOST_PATTERN = /^music\.youtube\.com$/i;
const YOUTUBE_SHORT_HOST_PATTERN = /^(?:www\.)?youtu\.be$/i;
const YOUTUBE_ID_PATH_PATTERN = /^\/(?:shorts|embed|live|v)\/([^/]+)/i;
const SPOTIFY_HOST_PATTERN = /^open\.spotify\.com$/i;
const SPOTIFY_PATH_PATTERN =
  /^(?:\/intl-[a-z-]+)?\/(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]+)\/?$/i;
const SPOTIFY_URI_PATTERN =
  /^spotify:(track|album|playlist|episode|show|artist):([A-Za-z0-9]+)$/i;
const QUERY_SEPARATOR = '&';
const QUERY_ASSIGNMENT = '=';
const VIDEO_QUERY_KEY = 'v';
const WATCH_PATH = '/watch';

/** Splits an http(s) link; undefined for anything else. */
export const splitLink = (value: string): SplitLink | undefined => {
  const match = LINK_PATTERN.exec(value.trim());

  if (!match) {
    return undefined;
  }

  const host = (match[2] ?? '')
    .replace(URL_USERINFO_PATTERN, '')
    .replace(URL_PORT_PATTERN, '')
    .toLowerCase();

  if (host.length === 0) {
    return undefined;
  }

  return {
    scheme: (match[1] ?? '').toLowerCase(),
    host,
    pathname: match[3] ?? '',
    query: match[4] ?? '',
  };
};

const readQueryValue = (query: string, key: string): string | undefined => {
  for (const pair of query.split(QUERY_SEPARATOR)) {
    const [name, value] = pair.split(QUERY_ASSIGNMENT);

    if (name === key && value !== undefined) {
      return value;
    }
  }

  return undefined;
};

/** Whether a value has the shape of a YouTube video id. */
export const isYouTubeVideoId = (value: unknown): value is string =>
  typeof value === 'string' && YOUTUBE_VIDEO_ID_PATTERN.test(value);

const toVideoId = (candidate: string | undefined): string | undefined => {
  return candidate !== undefined && YOUTUBE_VIDEO_ID_PATTERN.test(candidate)
    ? candidate
    : undefined;
};

const readYouTubeVideoId = (link: SplitLink): string | undefined => {
  if (YOUTUBE_SHORT_HOST_PATTERN.test(link.host)) {
    return toVideoId(link.pathname.slice(1).split('/')[0]);
  }

  if (link.pathname.toLowerCase() === WATCH_PATH) {
    return toVideoId(readQueryValue(link.query, VIDEO_QUERY_KEY));
  }

  return toVideoId(YOUTUBE_ID_PATH_PATTERN.exec(link.pathname)?.[1]);
};

/** A YouTube or YouTube Music link, with its video id when it names one video. */
export const parseYouTubeLink = (value: string): YouTubeLink | undefined => {
  const link = splitLink(value);

  if (!link) {
    return undefined;
  }

  const isMusic = YOUTUBE_MUSIC_HOST_PATTERN.test(link.host);
  const isYouTube =
    isMusic ||
    YOUTUBE_HOST_PATTERN.test(link.host) ||
    YOUTUBE_SHORT_HOST_PATTERN.test(link.host);

  if (!isYouTube) {
    return undefined;
  }

  const videoId = readYouTubeVideoId(link);

  return {
    service: isMusic ? 'youtube-music' : 'youtube',
    ...(videoId ? { videoId } : {}),
  };
};

/** A Spotify web link (`open.spotify.com/...`) or `spotify:` URI. */
export const parseSpotifyLink = (value: string): SpotifyLink | undefined => {
  const trimmed = value.trim();
  const uri = SPOTIFY_URI_PATTERN.exec(trimmed);
  const link = uri ? undefined : splitLink(trimmed);
  const path =
    link && SPOTIFY_HOST_PATTERN.test(link.host)
      ? SPOTIFY_PATH_PATTERN.exec(link.pathname)
      : undefined;
  const match = uri ?? path;

  if (!match) {
    return undefined;
  }

  return {
    service: 'spotify',
    entity: (match[1] ?? '').toLowerCase() as SpotifyEntityKind,
    id: match[2] ?? '',
  };
};

/** The canonical watch page for a video, used to open it in YouTube. */
export const getYouTubeWatchUrl = (videoId: string): string => {
  return `https://www.youtube.com/watch?v=${videoId}`;
};

/** The privacy-enhanced embed address for a video. */
export const getYouTubeEmbedUrl = (videoId: string): string => {
  return `https://www.youtube-nocookie.com/embed/${videoId}`;
};

/** The canonical open page for a Spotify entity. */
export const getSpotifyOpenUrl = (link: Omit<SpotifyLink, 'service'>) => {
  return `https://open.spotify.com/${link.entity}/${link.id}`;
};

/** Spotify's embed player address for an entity. */
export const getSpotifyEmbedUrl = (link: Omit<SpotifyLink, 'service'>) => {
  return `https://open.spotify.com/embed/${link.entity}/${link.id}`;
};
