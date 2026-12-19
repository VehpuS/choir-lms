import { getBrowserDocument } from './browser-dom';
import {
  YOUTUBE_IFRAME_API_URL,
  type YouTubeNamespace,
} from './youtube-iframe-api-types';

export const CAN_PLAY_YOUTUBE = true;

/** How long the script may take before a video counts as not loading. */
export const YOUTUBE_API_TIMEOUT_MS = 20000;

type YouTubeGlobals = {
  YT?: YouTubeNamespace & { loaded?: number };
  onYouTubeIframeAPIReady?: () => void;
};

let pending: Promise<YouTubeNamespace> | null = null;

const notLoaded = () => new Error('YouTube did not load.');

/**
 * Loads YouTube's IFrame API script once and resolves with `YT`. A failed load
 * (offline, blocked) rejects and is tried again on the next video.
 */
export const loadYouTubeIframeApi = (): Promise<YouTubeNamespace> => {
  const target = globalThis as YouTubeGlobals;
  const doc = getBrowserDocument();

  if (target.YT?.Player && target.YT.loaded === 1) {
    return Promise.resolve(target.YT);
  }

  if (!doc) {
    return Promise.reject(notLoaded());
  }

  if (pending) {
    return pending;
  }

  pending = new Promise<YouTubeNamespace>((resolve, reject) => {
    const previousReady = target.onYouTubeIframeAPIReady;
    const script = doc.createElement('script');
    const timeout = globalThis.setTimeout(() => fail(), YOUTUBE_API_TIMEOUT_MS);

    function fail() {
      globalThis.clearTimeout(timeout);
      script.remove();
      pending = null;
      reject(notLoaded());
    }

    target.onYouTubeIframeAPIReady = () => {
      previousReady?.();
      globalThis.clearTimeout(timeout);

      if (target.YT?.Player) {
        resolve(target.YT);
      } else {
        fail();
      }
    };
    script.src = YOUTUBE_IFRAME_API_URL;
    script.async = true;
    script.onerror = fail;
    doc.head.appendChild(script);
  });

  return pending;
};
