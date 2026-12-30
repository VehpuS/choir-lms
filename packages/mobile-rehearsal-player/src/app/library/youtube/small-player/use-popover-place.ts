import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, type View } from 'react-native';

import {
  FLOATING_VIDEO_GAP,
  FLOATING_VIDEO_STRIP_WIDTH,
  getFloatingFrameWidth,
  resolvePlaceBesidePopover,
  type VideoBox,
} from '../../../components/floating-video/floating-video-model';
import type { VideoSurface } from '../../../components/floating-video/floating-video-store';
import { getPlacedYouTubeRect } from '../player/youtube-player-placement';

type MeasurableElement = { getBoundingClientRect?: () => VideoBox };

export type PopoverPlace = ReturnType<typeof resolvePlaceBesidePopover>;

/**
 * Where the video goes while a popover is open, decided once as it opens.
 * Put `areaRef` on an element that fills the window inside its safe areas.
 */
export const usePopoverPlace = ({
  hasStrip,
  popover,
}: {
  /** The small player shows, so its buttons need the room too. */
  hasStrip: boolean;
  popover: VideoSurface | null;
}) => {
  const areaRef = useRef<View | null>(null);
  const [decided, setDecided] = useState<{
    id: number;
    place: PopoverPlace;
  } | null>(null);
  const frameWidth = getFloatingFrameWidth(useWindowDimensions());

  useEffect(() => {
    const area = (
      areaRef.current as MeasurableElement | null
    )?.getBoundingClientRect?.();
    const box = popover?.getBox?.();

    if (!popover || !area || !box) {
      setDecided(null);
      return;
    }

    const video = getPlacedYouTubeRect();

    setDecided({
      id: popover.id,
      place: resolvePlaceBesidePopover({
        area,
        current: video && {
          ...video,
          width:
            video.width +
            (hasStrip ? FLOATING_VIDEO_GAP + FLOATING_VIDEO_STRIP_WIDTH : 0),
        },
        frameWidth,
        popover: box,
      }),
    });
    // Decided as the popover opens: once the video has moved, asking again
    // would find it clear and send it back.
  }, [popover?.id]);

  return {
    areaRef,
    place: popover && decided?.id === popover.id ? decided.place : 'stay',
  };
};
