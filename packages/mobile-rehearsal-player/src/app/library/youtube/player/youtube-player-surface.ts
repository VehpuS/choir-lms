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
/** Over the app and under its modals (react-native-web puts those at 9999). */
const HOST_LAYER = 5;
/** Where the small player's slot and buttons go while a modal is open. */
export const OVER_MODALS_LAYER = 10000;

/**
 * The host's layer. Over modals it is above the slot too, which would paint
 * over the video in a tie: the slot is added to the page after the host.
 */
export const resolveYouTubeHostLayer = (isOverModals: boolean) =>
  isOverModals ? OVER_MODALS_LAYER + 1 : HOST_LAYER;

export type YouTubeSlotRect = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/** Where two boxes overlap, or null when they do not. */
export const intersectSlotRects = (
  a: YouTubeSlotRect,
  b: YouTubeSlotRect,
): YouTubeSlotRect | null => {
  const left = Math.max(a.left, b.left);
  const top = Math.max(a.top, b.top);
  const right = Math.min(a.left + a.width, b.left + b.width);
  const bottom = Math.min(a.top + a.height, b.top + b.height);

  return right > left && bottom > top
    ? { left, top, width: right - left, height: bottom - top }
    : null;
};

/**
 * The host's style for a slot, or for no slot. The host is fixed to the page,
 * so where a scrolling area hides part of it, it is clipped to the part that
 * shows (`visible`, in page coordinates), and never covers the header or the
 * controls. With no `visible`, nothing is clipped.
 */
/** The box the host takes for a slot: the slot, at least 200 by 200. */
export const resolveYouTubeHostBox = (
  rect: YouTubeSlotRect,
): YouTubeSlotRect => ({
  left: Math.round(rect.left),
  top: Math.round(rect.top),
  width: Math.round(Math.max(MIN_YOUTUBE_PLAYER_PX, rect.width)),
  height: Math.round(Math.max(MIN_YOUTUBE_PLAYER_PX, rect.height)),
});

export const resolveYouTubeHostStyle = (
  rect: YouTubeSlotRect | null,
  visible?: YouTubeSlotRect,
) => {
  if (!rect) {
    return {
      left: `${OFF_SCREEN_PX}px`,
      top: '0px',
      width: `${MIN_YOUTUBE_PLAYER_PX}px`,
      height: `${MIN_YOUTUBE_PLAYER_PX}px`,
      visibility: 'hidden',
      clipPath: 'none',
    };
  }

  const { left, top, width, height } = resolveYouTubeHostBox(rect);
  const shown = visible
    ? intersectSlotRects({ left, top, width, height }, visible)
    : null;
  const clipPath =
    shown &&
    (shown.left > left ||
      shown.top > top ||
      shown.width < width ||
      shown.height < height)
      ? `inset(${Math.round(shown.top - top)}px ${Math.round(
          left + width - (shown.left + shown.width),
        )}px ${Math.round(top + height - (shown.top + shown.height))}px ${Math.round(
          shown.left - left,
        )}px)`
      : 'none';

  return {
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    height: `${height}px`,
    visibility: 'visible',
    clipPath,
  };
};

/**
 * Called with whether the player shows, and, when it does not, whether only
 * scrolling put it out of view (so it can pick up again when scrolled back).
 */
type VisibilityListener = (isShown: boolean, isScrolledAway: boolean) => void;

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
    zIndex: String(resolveYouTubeHostLayer(false)),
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

type PlaceOptions = {
  /** Put away because its slot is out of view, not gone: it plays on after. */
  isScrolledAway?: boolean;
  /** Draws it above the app's modals. */
  isOverModals?: boolean;
};

/**
 * Lays the player over a slot, clipped to the part of it that shows, or puts
 * it away with null.
 */
export const placeYouTubePlayer = (
  rect: YouTubeSlotRect | null,
  visible?: YouTubeSlotRect,
  { isOverModals = false, isScrolledAway = false }: PlaceOptions = {},
) => {
  const host = getHost();

  if (host) {
    Object.assign(host.style, resolveYouTubeHostStyle(rect, visible), {
      zIndex: String(resolveYouTubeHostLayer(isOverModals)),
    });
  }

  const nextShown = rect !== null;

  if (nextShown !== isShown) {
    isShown = nextShown;
    visibilityListeners.forEach((listener) =>
      listener(nextShown, !nextShown && isScrolledAway),
    );
  }
};
