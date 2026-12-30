import { useRef, type RefObject } from 'react';
import type { View } from 'react-native';

export type UseYouTubeSlot = (options: {
  isActive: boolean;
  /** One of `YOUTUBE_CLAIM_PRIORITY`. */
  priority: number;
  /** Draws the video above the app's modals. */
  isOverModals?: boolean;
  /** Keeps the claim with no place for the video: it waits, paused. */
  isWaiting?: boolean;
}) => RefObject<View | null>;

/** YouTube plays in the web app only; the web version claims its player. */
export const useYouTubeSlot: UseYouTubeSlot = () => useRef<View>(null);
