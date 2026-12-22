import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

// How big YouTube's player is on the playback screen (youtube-track-type
// design 4). YouTube's rules forbid playing a video's sound without its
// picture, so `small` is the nearest to audio only: the player at YouTube's
// 200 by 200 px minimum, with the rest of the screen for the transport,
// lyrics and markers. One device-wide choice, set in Settings or by the
// button under the player.

type VideoSizeStorage = Pick<typeof AsyncStorage, 'getItem' | 'setItem'>;

export type YouTubeVideoSize = 'large' | 'small';

export const DEFAULT_YOUTUBE_VIDEO_SIZE: YouTubeVideoSize = 'large';

export const YOUTUBE_VIDEO_SIZE_STORAGE_KEY = 'choirlms.youtube.videoSize';

export const YOUTUBE_VIDEO_SIZE_COPY = {
  body: 'YouTube only plays a video with its picture showing. A small video keeps the player at YouTube’s smallest size, so the controls and lyrics have more room.',
  settingsSummary: 'How big YouTube videos play',
  settingsTitle: 'YouTube',
  showSmallerLabel: 'Smaller video',
  showLargerLabel: 'Larger video',
  smallVideoLabel: 'Small video',
} as const;

/** Anything but a stored `small` keeps the large video. */
export const parseYouTubeVideoSize = (stored: unknown): YouTubeVideoSize =>
  stored === 'small' ? 'small' : 'large';

export const restoreYouTubeVideoSize = async (
  storage: VideoSizeStorage = AsyncStorage,
): Promise<YouTubeVideoSize> => {
  try {
    return parseYouTubeVideoSize(
      await storage.getItem(YOUTUBE_VIDEO_SIZE_STORAGE_KEY),
    );
  } catch {
    return DEFAULT_YOUTUBE_VIDEO_SIZE;
  }
};

export const persistYouTubeVideoSize = async (
  size: YouTubeVideoSize,
  storage: VideoSizeStorage = AsyncStorage,
): Promise<void> => {
  try {
    await storage.setItem(YOUTUBE_VIDEO_SIZE_STORAGE_KEY, size);
  } catch {
    // The choice still applies for this session.
  }
};

let current: YouTubeVideoSize = DEFAULT_YOUTUBE_VIDEO_SIZE;
let restoring: Promise<void> | null = null;
let hasChanged = false;
const listeners = new Set<() => void>();

const publish = (next: YouTubeVideoSize) => {
  current = next;
  listeners.forEach((listener) => {
    listener();
  });
};

/** Reads the stored choice once; a change made meanwhile wins. */
export const ensureYouTubeVideoSizeRestored = (): Promise<void> => {
  restoring ??= restoreYouTubeVideoSize().then((restored) => {
    if (!hasChanged) {
      publish(restored);
    }
  });

  return restoring;
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  void ensureYouTubeVideoSizeRestored();

  return () => {
    listeners.delete(listener);
  };
};

export const getYouTubeVideoSize = (): YouTubeVideoSize => current;

export const setYouTubeVideoSize = (size: YouTubeVideoSize) => {
  hasChanged = true;
  publish(size);
  void persistYouTubeVideoSize(size);
};

export const useYouTubeVideoSize = (): YouTubeVideoSize => {
  return useSyncExternalStore(
    subscribe,
    getYouTubeVideoSize,
    getYouTubeVideoSize,
  );
};
