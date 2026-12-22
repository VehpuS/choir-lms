import { uniqBy } from 'es-toolkit';

import {
  getSpotifyEmbedUrl,
  getSpotifyOpenUrl,
  getYouTubeEmbedUrl,
  getYouTubeWatchUrl,
  parseSpotifyLink,
  parseYouTubeLink,
  splitLink,
  type SpotifyEntityKind,
  type StreamingService,
} from './streaming-links.ts';

/**
 * Links from a track to its original recording on a streaming service or the
 * web (external-music-sources design Decision 2). Only the link is stored; the
 * app never fetches or keeps the recording. Loops and adjusted tracks read
 * their owner's list, like lyrics and sheet music.
 */

export const MAX_ORIGINAL_RECORDING_LINKS = 5;
export const MAX_ORIGINAL_RECORDING_LABEL_LENGTH = 60;

export type OriginalRecordingService = StreamingService | 'web';

/** What the official embedded player needs; absent for a link that only opens. */
export type OriginalRecordingEmbed =
  | { kind: 'youtube'; videoId: string }
  | { kind: 'spotify'; entity: SpotifyEntityKind; id: string };

export type OriginalRecordingLink = {
  id: string;
  url: string;
  service: OriginalRecordingService;
  label: string;
  embed?: OriginalRecordingEmbed;
  addedAt: string;
};

export type OriginalRecordingUrlParse =
  | {
      status: 'ok';
      url: string;
      service: OriginalRecordingService;
      embed?: OriginalRecordingEmbed;
    }
  | { status: 'refused' };

export const STREAMING_SERVICE_LABELS: Record<StreamingService, string> = {
  youtube: 'YouTube',
  'youtube-music': 'YouTube Music',
  spotify: 'Spotify',
};

const WHITESPACE_RUN_PATTERN = /\s+/g;
const WWW_PREFIX_PATTERN = /^www\./;

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null;
};

const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === 'string' && value.trim().length > 0;
};

/**
 * Reads a pasted link. Streaming links are rewritten to their canonical page
 * (dropping tracking parameters); any other http(s) link is kept as typed.
 */
export const parseOriginalRecordingUrl = (
  value: string,
): OriginalRecordingUrlParse => {
  const trimmed = value.trim();
  const spotify = parseSpotifyLink(trimmed);

  if (spotify) {
    return {
      status: 'ok',
      url: getSpotifyOpenUrl(spotify),
      service: 'spotify',
      embed: { kind: 'spotify', entity: spotify.entity, id: spotify.id },
    };
  }

  const youtube = parseYouTubeLink(trimmed);

  if (youtube?.videoId) {
    return {
      status: 'ok',
      url:
        youtube.service === 'youtube-music'
          ? `https://music.youtube.com/watch?v=${youtube.videoId}`
          : getYouTubeWatchUrl(youtube.videoId),
      service: youtube.service,
      embed: { kind: 'youtube', videoId: youtube.videoId },
    };
  }

  if (youtube) {
    return { status: 'ok', url: trimmed, service: youtube.service };
  }

  return splitLink(trimmed)
    ? { status: 'ok', url: trimmed, service: 'web' }
    : { status: 'refused' };
};

/** The name a link gets when the user gives none: the service, or the site. */
export const getDefaultOriginalRecordingLabel = (
  service: OriginalRecordingService,
  url: string,
): string => {
  if (service !== 'web') {
    return STREAMING_SERVICE_LABELS[service];
  }

  return (splitLink(url)?.host ?? url).replace(WWW_PREFIX_PATTERN, '');
};

export const normalizeOriginalRecordingLabel = (
  value: string,
): string | undefined => {
  const label = value
    .replace(WHITESPACE_RUN_PATTERN, ' ')
    .trim()
    .slice(0, MAX_ORIGINAL_RECORDING_LABEL_LENGTH)
    .trim();

  return label.length === 0 ? undefined : label;
};

/** The official embed address for a link, when its service has one. */
export const getOriginalRecordingEmbedUrl = (
  embed: OriginalRecordingEmbed,
): string => {
  return embed.kind === 'youtube'
    ? getYouTubeEmbedUrl(embed.videoId)
    : getSpotifyEmbedUrl(embed);
};

export const createOriginalRecordingLinkId = (): string =>
  `original:${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Reads one stored link. The URL is parsed again, so the service and embed
 * always agree with it, whatever was stored.
 */
const parseStoredLink = (value: unknown): OriginalRecordingLink | undefined => {
  if (
    !isRecord(value) ||
    !isNonEmptyString(value.id) ||
    typeof value.url !== 'string' ||
    typeof value.addedAt !== 'string'
  ) {
    return undefined;
  }

  const parsed = parseOriginalRecordingUrl(value.url);

  if (parsed.status === 'refused') {
    return undefined;
  }

  const label =
    (typeof value.label === 'string'
      ? normalizeOriginalRecordingLabel(value.label)
      : undefined) ??
    getDefaultOriginalRecordingLabel(parsed.service, parsed.url);

  return {
    id: value.id,
    url: parsed.url,
    service: parsed.service,
    label,
    ...(parsed.embed ? { embed: parsed.embed } : {}),
    addedAt: value.addedAt,
  };
};

/**
 * Reads a stored list: unusable entries are dropped, the same URL is kept
 * once, and at most `MAX_ORIGINAL_RECORDING_LINKS` remain. Undefined when
 * nothing usable is left, so an empty list removes the field.
 */
export const parseOriginalRecordingLinks = (
  value: unknown,
): OriginalRecordingLink[] | undefined => {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const links = uniqBy(
    value
      .map(parseStoredLink)
      .filter((link): link is OriginalRecordingLink => link !== undefined),
    (link) => link.url,
  ).slice(0, MAX_ORIGINAL_RECORDING_LINKS);

  return links.length === 0 ? undefined : links;
};

export type OriginalRecordingAddResult =
  | {
      status: 'added';
      links: OriginalRecordingLink[];
      link: OriginalRecordingLink;
    }
  | { status: 'refused' | 'duplicate' | 'full' };

/** Appends a pasted link to a list, refusing a bad link, a repeat, or a sixth. */
export const addToOriginalRecordingLinks = (
  current: readonly OriginalRecordingLink[],
  addition: { url: string; label?: string },
  options: { id?: string; addedAt?: string } = {},
): OriginalRecordingAddResult => {
  const parsed = parseOriginalRecordingUrl(addition.url);

  if (parsed.status === 'refused') {
    return { status: 'refused' };
  }

  if (current.some((link) => link.url === parsed.url)) {
    return { status: 'duplicate' };
  }

  if (current.length >= MAX_ORIGINAL_RECORDING_LINKS) {
    return { status: 'full' };
  }

  const link: OriginalRecordingLink = {
    id: options.id ?? createOriginalRecordingLinkId(),
    url: parsed.url,
    service: parsed.service,
    label:
      normalizeOriginalRecordingLabel(addition.label ?? '') ??
      getDefaultOriginalRecordingLabel(parsed.service, parsed.url),
    ...(parsed.embed ? { embed: parsed.embed } : {}),
    addedAt: options.addedAt ?? new Date().toISOString(),
  };

  return { status: 'added', links: [...current, link], link };
};

/** Renames one link; an unusable label keeps the old one. */
export const renameInOriginalRecordingLinks = (
  current: readonly OriginalRecordingLink[],
  linkId: string,
  label: string,
): OriginalRecordingLink[] => {
  const normalized = normalizeOriginalRecordingLabel(label);

  return current.map((link) =>
    link.id === linkId && normalized ? { ...link, label: normalized } : link,
  );
};

export const removeFromOriginalRecordingLinks = (
  current: readonly OriginalRecordingLink[],
  linkId: string,
): OriginalRecordingLink[] => {
  return current.filter((link) => link.id !== linkId);
};
