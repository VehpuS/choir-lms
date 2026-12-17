import { appTheme } from '../../../utils/theme';
import { getBrowserDocument, type BrowserElement } from './browser-dom';

/**
 * Where YouTube's player lives on the page (external-music-sources Decision 5).
 * An iframe that moves in the DOM reloads, so the player stays in one fixed
 * host element under `body` and is laid over the slot the playback screen
 * shows. With no slot it waits off screen, paused: the app never plays a video
 * that cannot be seen.
 */

export const YOUTUBE_PLAYER_HOST_ID = 'youtube-player-host';
/** YouTube asks for an embedded player of at least 200 by 200 pixels. */
export const MIN_YOUTUBE_PLAYER_PX = 200;
const OFF_SCREEN_PX = -10000;

export type YouTubeSlotRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** The host's style for a slot, or for no slot. */
export const resolveYouTubeHostStyle = (rect: YouTubeSlotRect | null) => {
  if (!rect) {
    return {
      left: `${OFF_SCREEN_PX}px`,
      top: '0px',
      width: `${MIN_YOUTUBE_PLAYER_PX}px`,
      height: `${MIN_YOUTUBE_PLAYER_PX}px`,
      visibility: 'hidden',
    };
  }

  return {
    left: `${Math.round(rect.left)}px`,
    top: `${Math.round(rect.top)}px`,
    width: `${Math.round(Math.max(MIN_YOUTUBE_PLAYER_PX, rect.width))}px`,
    height: `${Math.round(Math.max(MIN_YOUTUBE_PLAYER_PX, rect.height))}px`,
    visibility: 'visible',
  };
};

type VisibilityListener = (isShown: boolean) => void;

let isShown = false;
const visibilityListeners = new Set<VisibilityListener>();

/** Whether a slot shows the player now. */
export const isYouTubePlayerShown = () => isShown;

/** Called each time the player comes on screen or goes off it. */
export const subscribeYouTubePlayerVisibility = (
  listener: VisibilityListener,
) => {
  visibilityListeners.add(listener);

  return () => {
    visibilityListeners.delete(listener);
  };
};

const getHost = (): BrowserElement | null => {
  const doc = getBrowserDocument();

  // Outside a full browser (tests, native) there is no page to lay it on.
  if (typeof doc?.getElementById !== 'function') {
    return null;
  }

  const existing = doc.getElementById(YOUTUBE_PLAYER_HOST_ID);

  if (existing) {
    return existing;
  }

  const host = doc.createElement('div');

  host.id = YOUTUBE_PLAYER_HOST_ID;
  host.setAttribute('data-testid', YOUTUBE_PLAYER_HOST_ID);
  Object.assign(host.style, {
    position: 'fixed',
    zIndex: '5',
    overflow: 'hidden',
    borderRadius: '12px',
    background: appTheme.colors.bgBehindSheet,
    ...resolveYouTubeHostStyle(null),
  });
  doc.body.appendChild(host);

  return host;
};

/** A fresh element for a new `YT.Player`, replacing the last video's. */
export const createYouTubePlayerElement = (): BrowserElement => {
  const host = getHost();

  if (!host) {
    throw new Error('YouTube videos play in the web app.');
  }

  const element = host.ownerDocument.createElement('div');

  element.style.width = '100%';
  element.style.height = '100%';
  host.replaceChildren(element);

  return element;
};

/** Lays the player over a slot, or puts it away with null. */
export const placeYouTubePlayer = (rect: YouTubeSlotRect | null) => {
  const host = getHost();

  if (host) {
    Object.assign(host.style, resolveYouTubeHostStyle(rect));
  }

  const nextShown = rect !== null;

  if (nextShown !== isShown) {
    isShown = nextShown;
    visibilityListeners.forEach((listener) => listener(nextShown));
  }
};
