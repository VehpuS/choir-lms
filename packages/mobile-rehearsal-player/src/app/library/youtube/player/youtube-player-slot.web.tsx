import {
  getYouTubeWatchUrl,
  getYouTubeVideoId,
  isYouTubeSource,
  type PlayableItem,
} from '@org/audio-library-models';
import { useEffect, useRef } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../../utils/theme';
import {
  getBrowserWindow,
  type BrowserElement,
  type BrowserWindow,
} from './browser-dom';
import { describeYouTubePlayerIssue } from './youtube-player-slot-model';
import {
  intersectSlotRects,
  MIN_YOUTUBE_PLAYER_PX,
  placeYouTubePlayer,
  resolveYouTubeHostBox,
  type YouTubeSlotRect,
} from './youtube-player-surface';
import { useActiveYouTubeEngine } from './use-active-youtube-engine';
import {
  setYouTubeVideoSize,
  useYouTubeVideoSize,
  YOUTUBE_VIDEO_SIZE_COPY,
} from './youtube-video-size';

const VIDEO_ASPECT_RATIO = 16 / 9;

const sameRect = (a: YouTubeSlotRect | null, b: YouTubeSlotRect | null) =>
  a === b ||
  (a !== null &&
    b !== null &&
    a.left === b.left &&
    a.top === b.top &&
    a.width === b.width &&
    a.height === b.height);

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
 * Keeps YouTube's player laid over this slot while it is mounted, following
 * scrolling and resizing each frame, and puts it away (paused) on unmount.
 */
const useYouTubePlayerPlacement = (isActive: boolean) => {
  const slotRef = useRef<View>(null);

  useEffect(() => {
    if (!isActive) {
      return undefined;
    }

    const browser = getBrowserWindow();
    let frame = 0;
    let last: YouTubeSlotRect | null = null;
    let lastVisible: YouTubeSlotRect | null = null;
    let wasPlaced = false;
    let clippingAncestors: BrowserElement[] | null = null;
    const follow = () => {
      const element = slotRef.current as unknown as BrowserElement | null;
      const box = element?.getBoundingClientRect();

      if (element && box) {
        const rect = {
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
        };
        // The clipping areas are found once; the page keeps them while the
        // slot is mounted.
        clippingAncestors ??= findClippingAncestors(element, browser);

        // What shows of the player's own box, which may be larger.
        const visible = resolveVisibleBox(
          resolveYouTubeHostBox(rect),
          clippingAncestors,
          browser,
        );

        if (
          !wasPlaced ||
          !sameRect(last, rect) ||
          !sameRect(lastVisible, visible)
        ) {
          wasPlaced = true;
          last = rect;
          lastVisible = visible;
          // Scrolled out of view, the video is put away and pauses: the app
          // never plays a video nobody can see (design Decision 5). Scrolled
          // back, it carries on.
          placeYouTubePlayer(
            visible ? rect : null,
            visible ?? undefined,
            visible === null,
          );
        }
      }

      frame = browser?.requestAnimationFrame(follow) ?? 0;
    };

    follow();

    return () => {
      browser?.cancelAnimationFrame(frame);
      placeYouTubePlayer(null);
    };
  }, [isActive]);

  return slotRef;
};

/** Where YouTube's player shows on the playback screen, for a YouTube track. */
export const YouTubePlayerSlot = ({ item }: { item: PlayableItem }) => {
  const isYouTube = isYouTubeSource(item.source);
  const { issue } = useActiveYouTubeEngine();
  const slotRef = useYouTubePlayerPlacement(
    isYouTube && issue?.kind !== 'unavailable',
  );
  const videoId = getYouTubeVideoId(item.source);
  const message = describeYouTubePlayerIssue(issue);
  // Small keeps the player at YouTube's minimum (youtube-track-type design 4).
  const videoSize = useYouTubeVideoSize();
  const isSmall = videoSize === 'small';

  if (!isYouTube) {
    return null;
  }

  return (
    <View style={styles.container}>
      {issue?.kind === 'unavailable' ? null : (
        <View
          accessibilityLabel="YouTube player"
          ref={slotRef}
          style={[styles.slot, isSmall ? styles.slotSmall : null]}
          testID="youtube-player-slot"
        />
      )}
      {issue?.kind === 'unavailable' ? null : (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setYouTubeVideoSize(isSmall ? 'large' : 'small');
          }}
          style={styles.sizeToggle}
        >
          <Text style={styles.link}>
            {isSmall
              ? YOUTUBE_VIDEO_SIZE_COPY.showLargerLabel
              : YOUTUBE_VIDEO_SIZE_COPY.showSmallerLabel}
          </Text>
        </Pressable>
      )}
      {message ? <Text style={styles.message}>{message}</Text> : null}
      {issue?.kind === 'unavailable' && videoId ? (
        <Pressable
          accessibilityRole="link"
          onPress={() => {
            void Linking.openURL(getYouTubeWatchUrl(videoId));
          }}
        >
          <Text style={styles.link}>Open in YouTube</Text>
        </Pressable>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: 8,
    marginVertical: 8,
  },
  slot: {
    alignSelf: 'stretch',
    aspectRatio: VIDEO_ASPECT_RATIO,
    minHeight: MIN_YOUTUBE_PLAYER_PX,
    minWidth: MIN_YOUTUBE_PLAYER_PX,
    borderRadius: 12,
    backgroundColor: appTheme.colors.bgBehindSheet,
  },
  slotSmall: {
    alignSelf: 'center',
    aspectRatio: undefined,
    height: MIN_YOUTUBE_PLAYER_PX,
    width: MIN_YOUTUBE_PLAYER_PX,
  },
  sizeToggle: {
    alignSelf: 'center',
    paddingVertical: 4,
  },
  message: {
    color: appTheme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  link: {
    color: appTheme.colors.accentText,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
});
