import { StyleSheet, Switch, Text, View } from 'react-native';

import {
  setYouTubeVideoSize,
  useYouTubeVideoSize,
  YOUTUBE_VIDEO_SIZE_COPY,
  type YouTubeVideoSize,
} from '../../library/youtube/player/youtube-video-size';
import { appTheme } from '../../utils/theme';

type YouTubeSectionViewProps = {
  onVideoSizeChange: (size: YouTubeVideoSize) => void;
  videoSize: YouTubeVideoSize;
};

/** The `Small video` switch, off by default (youtube-track-type design 4). */
export const YouTubeSectionView = ({
  onVideoSizeChange,
  videoSize,
}: YouTubeSectionViewProps) => {
  return (
    <View style={styles.section}>
      <Text style={styles.body}>{YOUTUBE_VIDEO_SIZE_COPY.body}</Text>
      <View style={styles.row}>
        <Text style={styles.rowTitle}>
          {YOUTUBE_VIDEO_SIZE_COPY.smallVideoLabel}
        </Text>
        <Switch
          accessibilityLabel={YOUTUBE_VIDEO_SIZE_COPY.smallVideoLabel}
          onValueChange={(isSmall) => {
            onVideoSizeChange(isSmall ? 'small' : 'large');
          }}
          value={videoSize === 'small'}
        />
      </View>
    </View>
  );
};

export const YouTubeSection = () => {
  const videoSize = useYouTubeVideoSize();

  return (
    <YouTubeSectionView
      onVideoSizeChange={setYouTubeVideoSize}
      videoSize={videoSize}
    />
  );
};

const styles = StyleSheet.create({
  body: {
    color: appTheme.colors.textMuted,
    fontSize: 13,
    lineHeight: 18,
  },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: appTheme.space.sm,
    justifyContent: 'space-between',
  },
  rowTitle: {
    color: appTheme.colors.text,
    flexShrink: 1,
    fontSize: 15,
    fontWeight: appTheme.fontWeight.medium,
  },
  section: { gap: appTheme.space.sm },
});
