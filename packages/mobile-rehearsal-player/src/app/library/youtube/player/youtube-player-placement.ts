import { getBrowserWindow, type BrowserWindow } from './browser-dom';
import {
  intersectSlotRects,
  placeYouTubePlayer,
  type YouTubeSlotRect,
} from './youtube-player-surface';

/**
 * Which slot shows the session's one YouTube player (youtube-small-player
 * design 1). Every slot that could show it holds a claim; one frame loop lays
 * the player over the most important one, following it as it scrolls, resizes
 * or animates. The player is put away only when a frame finds no claim, so a
 * slot that goes in the same update as another comes hands the video over
 * without pausing it.
 */

/** Higher wins. The last to claim wins between equals. */
export const YOUTUBE_CLAIM_PRIORITY = {
  /** The small player in the shell's corner, or the slot in the side pane. */
  minimized: 1,
  /** The slot on the playback screen. */
  playbackScreen: 2,
  /** The small player over a sheet, menu or viewer. */
  overlay: 3,
} as const;

/** What a claim measures: its box, and the part of it that shows. */
export type YouTubeSlotMeasure = {
  rect: YouTubeSlotRect;
  /** Null when the slot is scrolled out of view. */
  visible: YouTubeSlotRect | null;
};

export type YouTubePlayerClaim = {
  priority: number;
  /** Drawn above modals, which cover the player otherwise. */
  isOverModals?: boolean;
  /**
   * `wait` puts the video away and pauses it until there is room again; null
   * means the slot is not laid out yet, so the player stays where it was.
   */
  measure: () => YouTubeSlotMeasure | 'wait' | null;
};

/** How long the player glides from one slot to another. */
export const YOUTUBE_GLIDE_MS = 240;
/**
 * How long a slot may be out of view before the video is put away. The
 * playback screen slides in from below the window and out again, which must
 * not pause the video it takes over or hands back.
 */
export const YOUTUBE_OUT_OF_VIEW_GRACE_MS = 400;
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export type PlacementDependencies = {
  browser: () => BrowserWindow | null;
  now: () => number;
  place: typeof placeYouTubePlayer;
  prefersReducedMotion: () => boolean;
};

const defaultDependencies: PlacementDependencies = {
  browser: getBrowserWindow,
  now: () => Date.now(),
  place: placeYouTubePlayer,
  prefersReducedMotion: () =>
    getBrowserWindow()?.matchMedia?.(REDUCED_MOTION_QUERY).matches === true,
};

const isSameRect = (a: YouTubeSlotRect | null, b: YouTubeSlotRect | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

const easeOut = (progress: number) => 1 - (1 - progress) ** 3;

/** The box `progress` (0 to 1) of the way from one to the other. */
export const glideBetween = (
  from: YouTubeSlotRect,
  to: YouTubeSlotRect,
  progress: number,
): YouTubeSlotRect => {
  const eased = easeOut(Math.min(1, Math.max(0, progress)));
  const between = (a: number, b: number) => a + (b - a) * eased;

  return {
    height: between(from.height, to.height),
    left: between(from.left, to.left),
    top: between(from.top, to.top),
    width: between(from.width, to.width),
  };
};

type Placed = {
  isOverModals: boolean;
  rect: YouTubeSlotRect;
  visible: YouTubeSlotRect;
};

export const createYouTubePlayerPlacement = (
  dependencies: PlacementDependencies = defaultDependencies,
) => {
  const claims = new Set<YouTubePlayerClaim>();
  let isRunning = false;
  let placed: Placed | null = null;
  let isAway = false;
  let holder: YouTubePlayerClaim | null = null;
  let glide: { from: YouTubeSlotRect; startedAt: number } | null = null;
  let outOfViewSince: number | null = null;

  const getHolder = () => {
    let best: YouTubePlayerClaim | null = null;

    for (const claim of claims) {
      if (!best || claim.priority >= best.priority) {
        best = claim;
      }
    }

    return best;
  };

  const putAway = (isScrolledAway: boolean) => {
    if (placed !== null || isAway !== isScrolledAway) {
      dependencies.place(null, undefined, { isScrolledAway });
    }

    placed = null;
    glide = null;
    isAway = isScrolledAway;
  };

  /** One frame. False once there is nothing left to follow. */
  const step = (): boolean => {
    const next = getHolder();

    if (!next) {
      holder = null;
      outOfViewSince = null;
      putAway(false);

      return false;
    }

    const measured = next.measure();

    if (measured === null) {
      return true;
    }

    if (measured === 'wait') {
      holder = next;
      putAway(true);

      return true;
    }

    if (measured.visible === null) {
      outOfViewSince ??= dependencies.now();

      if (
        !placed ||
        dependencies.now() - outOfViewSince >= YOUTUBE_OUT_OF_VIEW_GRACE_MS
      ) {
        holder = next;
        putAway(true);
      }

      return true;
    }

    outOfViewSince = null;

    if (holder !== next) {
      holder = next;
      glide =
        placed && !dependencies.prefersReducedMotion()
          ? { from: placed.rect, startedAt: dependencies.now() }
          : null;
    }

    const progress = glide
      ? (dependencies.now() - glide.startedAt) / YOUTUBE_GLIDE_MS
      : 1;
    const isGliding = glide !== null && progress < 1;
    const rect =
      glide && isGliding
        ? glideBetween(glide.from, measured.rect, progress)
        : measured.rect;
    const shown: Placed = {
      isOverModals: next.isOverModals ?? false,
      rect,
      // Between two slots nothing clips it, so it is whole all the way.
      visible: isGliding ? rect : measured.visible,
    };

    if (!isGliding) {
      glide = null;
    }

    if (
      !placed ||
      !isSameRect(placed.rect, shown.rect) ||
      !isSameRect(placed.visible, shown.visible) ||
      placed.isOverModals !== shown.isOverModals
    ) {
      dependencies.place(shown.rect, shown.visible, {
        isOverModals: shown.isOverModals,
      });
      placed = shown;
      isAway = false;
    }

    return true;
  };

  const follow = () => {
    const browser = dependencies.browser();

    if (step() && browser) {
      browser.requestAnimationFrame(follow);
    } else {
      isRunning = false;
    }
  };

  return {
    /** Asks for the player; call the result to let it go. */
    claim: (claim: YouTubePlayerClaim) => {
      claims.add(claim);

      if (!isRunning) {
        isRunning = true;
        follow();
      }

      return () => {
        claims.delete(claim);
      };
    },
    /** Where the player shows now; null when it is put away. */
    getPlacedRect: (): YouTubeSlotRect | null =>
      placed && intersectSlotRects(placed.rect, placed.visible),
  };
};

const placement = createYouTubePlayerPlacement();

export const claimYouTubePlayer = placement.claim;
export const getPlacedYouTubeRect = placement.getPlacedRect;
