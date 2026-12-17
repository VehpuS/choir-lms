import {
  getYouTubeWatchUrl,
  getYouTubeVideoId,
  isYouTubeSource,
  type PlayableItem,
} from '@org/audio-library-models';
import { useEffect, useRef } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../../utils/theme';
import { getBrowserWindow, type BrowserElement } from './browser-dom';
import { describeYouTubePlayerIssue } from './youtube-player-slot-model';
import {
  MIN_YOUTUBE_PLAYER_PX,
  placeYouTubePlayer,
  type YouTubeSlotRect,
} from './youtube-player-surface';
import { useActiveYouTubeEngine } from './use-active-youtube-engine';

const VIDEO_ASPECT_RATIO = 16 / 9;

const sameRect = (a: YouTubeSlotRect | null, b: YouTubeSlotRect) =>
  a !== null &&
  a.left === b.left &&
  a.top === b.top &&
  a.width === b.width &&
  a.height === b.height;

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
    const follow = () => {
      const element = slotRef.current as unknown as BrowserElement | null;
      const box = element?.getBoundingClientRect();

      if (box) {
        const rect = {
          left: box.left,
          top: box.top,
          width: box.width,
          height: box.height,
        };

        if (!sameRect(last, rect)) {
          last = rect;
          placeYouTubePlayer(rect);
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

  if (!isYouTube) {
    return null;
  }

  return (
    <View style={styles.container}>
      {issue?.kind === 'unavailable' ? null : (
        <View
          accessibilityLabel="YouTube player"
          ref={slotRef}
          style={styles.slot}
          testID="youtube-player-slot"
        />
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
