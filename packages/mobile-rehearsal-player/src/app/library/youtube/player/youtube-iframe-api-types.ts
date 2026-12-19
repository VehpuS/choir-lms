import type { YouTubePlayerApi } from '../engine/youtube-engine';
import type { BrowserElement } from './browser-dom';

/**
 * The IFrame API's `YT` namespace, as far as this app uses it. The script is
 * YouTube's own (`https://www.youtube.com/iframe_api`), loaded once on the web
 * the first time a video plays; there is no copy of it in the app.
 */

export type YouTubePlayerEvent = { data: number };

export type YouTubePlayerConstructorOptions = {
  host?: string;
  videoId: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: () => void;
    onStateChange?: (event: YouTubePlayerEvent) => void;
    onError?: (event: YouTubePlayerEvent) => void;
    onPlaybackRateChange?: (event: YouTubePlayerEvent) => void;
    onAutoplayBlocked?: () => void;
  };
};

export type YouTubeNamespace = {
  Player: new (
    element: BrowserElement,
    options: YouTubePlayerConstructorOptions,
  ) => YouTubePlayerApi;
};

export const YOUTUBE_IFRAME_API_URL = 'https://www.youtube.com/iframe_api';
/** The privacy-enhanced host, the one the app's content policy allows to frame. */
export const YOUTUBE_PLAYER_HOST = 'https://www.youtube-nocookie.com';
