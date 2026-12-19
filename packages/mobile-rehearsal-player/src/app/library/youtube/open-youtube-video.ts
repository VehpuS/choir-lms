import {
  getYouTubeVideoId,
  getYouTubeWatchUrl,
  type DriveAudioSource,
} from '@org/audio-library-models';
import { Linking } from 'react-native';

/** Opens a YouTube track's video on YouTube itself, in a new tab on web. */
export const openYouTubeVideo = (source: DriveAudioSource) => {
  const videoId = getYouTubeVideoId(source);

  if (!videoId) {
    return;
  }

  Linking.openURL(getYouTubeWatchUrl(videoId)).catch((error: unknown) => {
    console.warn('Could not open the video on YouTube.', error);
  });
};
