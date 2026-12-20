import {
  getYouTubeVideoId,
  type PlayableItem,
} from '@org/audio-library-models';

import {
  getBrowserDocument,
  getBrowserWindow,
  type BrowserElement,
} from './browser-dom';
import {
  createYouTubeEngine,
  type YouTubeEngine,
  type YouTubePlayerApi,
} from '../engine/youtube-engine';
import { loadYouTubeIframeApi } from './youtube-iframe-api';
import {
  YOUTUBE_PLAYER_HOST,
  type YouTubeNamespace,
} from './youtube-iframe-api-types';
import {
  createYouTubePlayerElement,
  isYouTubePlayerShown,
  subscribeYouTubePlayerVisibility,
} from './youtube-player-surface';
import { YouTubeUnavailableError } from '../youtube-unavailable-error';

/** How long a video may take to get ready before the load counts as failed. */
export const YOUTUBE_READY_TIMEOUT_MS = 20000;

export { YouTubeUnavailableError };

export type LoadYouTubeEngineDependencies = {
  loadApi: () => Promise<YouTubeNamespace>;
  createElement: () => BrowserElement;
  origin?: string;
  readyTimeoutMs?: number;
};

const defaultDependencies = (): LoadYouTubeEngineDependencies => ({
  loadApi: loadYouTubeIframeApi,
  createElement: createYouTubePlayerElement,
  origin: getBrowserWindow()?.location.origin,
});

const isPageHidden = () => getBrowserDocument()?.visibilityState === 'hidden';

/**
 * Whether the video can be seen now: a slot shows it and the page is not in
 * the background. The page can be hidden before the engine listens for it
 * (while the API or the player loads), so a play checks both.
 */
const isVideoVisible = () => isYouTubePlayerShown() && !isPageHidden();

/**
 * Pauses the video when the playback screen stops showing it or the app goes
 * to the background (design Decision 5), and starts a play that waited for the
 * player once it shows. Disposing the engine stops listening.
 */
const followPlayerVisibility = (engine: YouTubeEngine): YouTubeEngine => {
  const stopFollowingSlot = subscribeYouTubePlayerVisibility(
    (isShown, isScrolledAway) => {
      if (isShown && !isPageHidden()) {
        engine.handlePlayerShown();
      } else if (isScrolledAway) {
        // Only scrolled out of view: it plays on once scrolled back.
        engine.pauseUntilShown();
      } else {
        engine.pause();
      }
    },
  );
  // Hidden pauses; shown again starts a play that waited while it was hidden.
  const pauseWhenHidden = () => {
    if (isPageHidden()) {
      engine.pause();
    } else if (isYouTubePlayerShown()) {
      engine.handlePlayerShown();
    }
  };

  const doc = getBrowserDocument();

  doc?.addEventListener('visibilitychange', pauseWhenHidden);

  const dispose = engine.dispose;

  engine.dispose = () => {
    stopFollowingSlot();

    doc?.removeEventListener('visibilitychange', pauseWhenHidden);

    dispose();
  };

  return engine;
};

/**
 * Builds YouTube's player for the item's video in the player host and
 * resolves with its engine once the player is ready. An error before then
 * (the video is gone, private or not embeddable) rejects.
 */
export const loadYouTubeEngine = async (
  item: PlayableItem,
  dependencies: LoadYouTubeEngineDependencies = defaultDependencies(),
): Promise<YouTubeEngine> => {
  const videoId = getYouTubeVideoId(item.source);

  if (!videoId) {
    throw new Error('This track has no YouTube video.');
  }

  const api = await dependencies.loadApi();
  const element = dependencies.createElement();

  return new Promise<YouTubeEngine>((resolve, reject) => {
    let engine: YouTubeEngine | null = null;
    let player: YouTubePlayerApi | null = null;
    let settled = false;
    const timeout = globalThis.setTimeout(() => {
      fail(new Error('YouTube did not load.'));
    }, dependencies.readyTimeoutMs ?? YOUTUBE_READY_TIMEOUT_MS);

    function fail(error: Error) {
      if (settled) {
        return;
      }

      settled = true;
      globalThis.clearTimeout(timeout);
      player?.destroy();
      reject(error);
    }

    player = new api.Player(element, {
      host: YOUTUBE_PLAYER_HOST,
      videoId,
      width: '100%',
      height: '100%',
      playerVars: {
        playsinline: 1,
        rel: 0,
        ...(dependencies.origin ? { origin: dependencies.origin } : {}),
      },
      events: {
        onReady: () => {
          if (settled || !player) {
            return;
          }

          settled = true;
          globalThis.clearTimeout(timeout);
          engine = followPlayerVisibility(
            createYouTubeEngine({
              player,
              videoId,
              durationMs: item.source.durationMs,
              isPlayerShown: isVideoVisible,
            }),
          );
          resolve(engine);
        },
        onStateChange: (event) => engine?.handlePlayerState(event.data),
        onPlaybackRateChange: (event) =>
          engine?.handlePlaybackRateChange(event.data),
        onAutoplayBlocked: () => engine?.handleAutoplayBlocked(),
        onError: (event) => {
          if (engine) {
            engine.handlePlayerError(event.data);
          } else {
            fail(new YouTubeUnavailableError(event.data));
          }
        },
      },
    });
  });
};
