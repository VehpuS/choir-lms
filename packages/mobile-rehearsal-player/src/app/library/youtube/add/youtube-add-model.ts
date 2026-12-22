import {
  getYouTubeWatchUrl,
  parseYouTubeVideoLink,
} from '@org/audio-library-models';

/**
 * `Add from YouTube` (external-music-sources task 3.3): a pasted link to one
 * video becomes a track. Its name comes from YouTube's public oEmbed answer,
 * or is the link when that does not answer.
 */

export const YOUTUBE_OEMBED_URL = 'https://www.youtube.com/oembed';
export const YOUTUBE_TITLE_TIMEOUT_MS = 5000;
export const YOUTUBE_NOTICE_STORAGE_KEY = 'choirlms.youtube.notice-seen';

export const YOUTUBE_TRACK_NOTICE =
  'YouTube tracks play in YouTube’s own player, which shows the video while it plays. Speed, loops and markers work. Pitch, the waveform, intros, recording and “Keep offline” do not, and nothing is downloaded.';

export const YOUTUBE_LINK_HELP =
  'Paste a link to one video from YouTube or YouTube Music.';

export type YouTubeLinkCheck =
  | { status: 'empty' }
  | { status: 'invalid'; message: string }
  | { status: 'ok'; videoId: string };

export const checkYouTubeLink = (value: string): YouTubeLinkCheck => {
  if (value.trim().length === 0) {
    return { status: 'empty' };
  }

  const videoId = parseYouTubeVideoLink(value);

  return videoId
    ? { status: 'ok', videoId }
    : {
        status: 'invalid',
        message:
          'That isn’t a link to a YouTube video. Copy the link from the video’s “Share” button.',
      };
};

export const buildYouTubeOEmbedUrl = (videoId: string): string =>
  `${YOUTUBE_OEMBED_URL}?format=json&url=${encodeURIComponent(
    getYouTubeWatchUrl(videoId),
  )}`;

type FetchResponse = { ok: boolean; json: () => Promise<unknown> };
export type YouTubeTitleFetch = (
  url: string,
  init: { signal: AbortSignal },
) => Promise<FetchResponse>;

/** The video's title from YouTube, or null when YouTube does not answer. */
export const fetchYouTubeTitle = async (
  videoId: string,
  fetchFn: YouTubeTitleFetch = globalThis.fetch as unknown as YouTubeTitleFetch,
  timeoutMs = YOUTUBE_TITLE_TIMEOUT_MS,
): Promise<string | null> => {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchFn(buildYouTubeOEmbedUrl(videoId), {
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const body = (await response.json()) as { title?: unknown };

    return typeof body.title === 'string' && body.title.trim().length > 0
      ? body.title.trim()
      : null;
  } catch {
    return null;
  } finally {
    globalThis.clearTimeout(timeout);
  }
};

type NoticeStorage = {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
};

const getNoticeStorage = (): NoticeStorage | null => {
  try {
    return (
      (globalThis as { localStorage?: NoticeStorage }).localStorage ?? null
    );
  } catch {
    return null;
  }
};

/** Whether the notice about what YouTube tracks can do was already read. */
export const hasSeenYouTubeNotice = (
  storage: NoticeStorage | null = getNoticeStorage(),
): boolean => storage?.getItem(YOUTUBE_NOTICE_STORAGE_KEY) === '1';

export const markYouTubeNoticeSeen = (
  storage: NoticeStorage | null = getNoticeStorage(),
) => {
  try {
    storage?.setItem(YOUTUBE_NOTICE_STORAGE_KEY, '1');
  } catch {
    // A full or blocked store only means the notice shows again.
  }
};
