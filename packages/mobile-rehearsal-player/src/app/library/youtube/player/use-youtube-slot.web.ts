import { useEffect, useRef } from 'react';
import type { View } from 'react-native';

import {
  getBrowserWindow,
  type BrowserElement,
  type BrowserWindow,
} from './browser-dom';
import type { UseYouTubeSlot } from './use-youtube-slot';
import { claimYouTubePlayer } from './youtube-player-placement';
import {
  intersectSlotRects,
  resolveYouTubeHostBox,
  type YouTubeSlotRect,
} from './youtube-player-surface';

const CLIPPING = /(auto|scroll|hidden)/;

/** The areas around the slot that cut off what scrolls out of them. */
const findClippingAncestors = (
  element: BrowserElement,
  browser: BrowserWindow | null,
): BrowserElement[] => {
  const found: BrowserElement[] = [];
  let ancestor = element.parentElement ?? null;

  while (ancestor) {
    const style = browser?.getComputedStyle?.(ancestor);

    if (
      style &&
      (CLIPPING.test(style.overflowY) || CLIPPING.test(style.overflowX))
    ) {
      found.push(ancestor);
    }

    ancestor = ancestor.parentElement ?? null;
  }

  return found;
};

/**
 * The part of the player's box the person can see: inside the window and
 * every clipping area around the slot. Null when it is scrolled out of view.
 */
const resolveVisibleBox = (
  box: YouTubeSlotRect,
  clippingAncestors: readonly BrowserElement[],
  browser: BrowserWindow | null,
): YouTubeSlotRect | null => {
  let visible: YouTubeSlotRect | null =
    browser?.innerWidth && browser.innerHeight
      ? intersectSlotRects(box, {
          left: 0,
          top: 0,
          width: browser.innerWidth,
          height: browser.innerHeight,
        })
      : box;

  for (const ancestor of clippingAncestors) {
    if (!visible) {
      break;
    }

    visible = intersectSlotRects(visible, ancestor.getBoundingClientRect());
  }

  return visible;
};

/**
 * Claims YouTube's player for the element the result is put on, while active.
 * Scrolled out of view the video is put away and pauses, and scrolled back it
 * carries on: the app never plays a video nobody can see.
 */
export const useYouTubeSlot: UseYouTubeSlot = ({
  isActive,
  isOverModals = false,
  isWaiting = false,
  priority,
}) => {
  const slotRef = useRef<View>(null);

  useEffect(() => {
    if (!isActive) {
      return undefined;
    }

    if (isWaiting) {
      return claimYouTubePlayer({ measure: () => 'wait', priority });
    }

    const browser = getBrowserWindow();
    let clippingAncestors: BrowserElement[] | null = null;

    return claimYouTubePlayer({
      isOverModals,
      measure: () => {
        const element = slotRef.current as unknown as BrowserElement | null;
        const box = element?.getBoundingClientRect();

        if (!element || !box || box.width === 0) {
          return null;
        }

        const rect = {
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
        };

        // The clipping areas are found once; the page keeps them while the
        // slot is mounted.
        clippingAncestors ??= findClippingAncestors(element, browser);

        return {
          rect,
          // What shows of the player's own box, which may be larger.
          visible: resolveVisibleBox(
            resolveYouTubeHostBox(rect),
            clippingAncestors,
            browser,
          ),
        };
      },
      priority,
    });
  }, [isActive, isOverModals, isWaiting, priority]);

  return slotRef;
};
