import { isYouTubeSource, type PlayableItem } from '@org/audio-library-models';
import { StyleSheet, View } from 'react-native';

import { FLOATING_VIDEO_HEIGHT } from '../../../components/floating-video/floating-video-model';
import { useFloatingVideo } from '../../../components/floating-video/floating-video-store';
import { appTheme } from '../../../utils/theme';
import { useActiveYouTubeEngine } from '../player/use-active-youtube-engine';
import { useYouTubeSlot } from '../player/use-youtube-slot';
import { YOUTUBE_CLAIM_PRIORITY } from '../player/youtube-player-placement';

/** Whether the side pane shows a video, so the pane makes room for it. */
export const useIsVideoInPane = (item: PlayableItem | null) => {
  const isWanted = useFloatingVideo((state) => state.isWanted);
  const { issue } = useActiveYouTubeEngine();

  return (
    isWanted &&
    item !== null &&
    isYouTubeSource(item.source) &&
    issue?.kind !== 'unavailable'
  );
};

/** The video at the top of the wide-short Now Playing pane (design 6). */
export const YouTubePaneSlot = () => {
  const slotRef = useYouTubeSlot({
    isActive: true,
    priority: YOUTUBE_CLAIM_PRIORITY.minimized,
  });

  return <View ref={slotRef} style={styles.slot} testID="youtube-pane-slot" />;
};

const styles = StyleSheet.create({
  slot: {
    alignSelf: 'stretch',
    height: FLOATING_VIDEO_HEIGHT,
    borderRadius: 12,
    backgroundColor: appTheme.colors.bgBehindSheet,
  },
});
