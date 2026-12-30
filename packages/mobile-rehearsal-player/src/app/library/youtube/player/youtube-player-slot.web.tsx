import {
  getYouTubeWatchUrl,
  getYouTubeVideoId,
  isYouTubeSource,
  type PlayableItem,
} from '@org/audio-library-models';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { appTheme } from '../../../utils/theme';
import { describeYouTubePlayerIssue } from './youtube-player-slot-model';
import { YOUTUBE_CLAIM_PRIORITY } from './youtube-player-placement';
import { MIN_YOUTUBE_PLAYER_PX } from './youtube-player-surface';
import { useActiveYouTubeEngine } from './use-active-youtube-engine';
import { useYouTubeSlot } from './use-youtube-slot';
import {
  setYouTubeVideoSize,
  useYouTubeVideoSize,
  YOUTUBE_VIDEO_SIZE_COPY,
} from './youtube-video-size';

const VIDEO_ASPECT_RATIO = 16 / 9;

/** Where YouTube's player shows on the playback screen, for a YouTube track. */
export const YouTubePlayerSlot = ({ item }: { item: PlayableItem }) => {
  const isYouTube = isYouTubeSource(item.source);
  const { issue } = useActiveYouTubeEngine();
  const slotRef = useYouTubeSlot({
    isActive: isYouTube && issue?.kind !== 'unavailable',
    priority: YOUTUBE_CLAIM_PRIORITY.playbackScreen,
  });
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
