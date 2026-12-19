import type { YouTubeNamespace } from './youtube-iframe-api-types';

/** Whether this build can play YouTube videos: only the web app can for now. */
export const CAN_PLAY_YOUTUBE = false;

export const loadYouTubeIframeApi = (): Promise<YouTubeNamespace> =>
  Promise.reject(new Error('YouTube videos play in the web app.'));
