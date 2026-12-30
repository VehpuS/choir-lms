import { useEffect, useRef, type RefObject } from 'react';
import { useWindowDimensions, type View } from 'react-native';

import { useKeyboardInset } from '../keyboard-safe/use-keyboard-inset';
import {
  resolveVideoRoomAboveSheet,
  type VideoBox,
  type VideoSurfaceKind,
} from './floating-video-model';
import { openVideoSurface, useFloatingVideo } from './floating-video-store';

type MeasurableElement = { getBoundingClientRect?: () => VideoBox };

/**
 * Reports a sheet, dialog, viewer or popover while it is open (null: not
 * open), so a small video keeps clear of it.
 */
export const useVideoSurface = (kind: VideoSurfaceKind | null) => {
  useEffect(() => (kind ? openVideoSurface({ kind }) : undefined), [kind]);
};

/** The same for a popover: put the result on the element that must stay clear. */
export const useVideoPopover = (): RefObject<View | null> => {
  const ref = useRef<View | null>(null);

  useEffect(
    () =>
      openVideoSurface({
        getBox: () => {
          const element = ref.current as MeasurableElement | null;

          return element?.getBoundingClientRect?.() ?? null;
        },
        kind: 'popover',
      }),
    [],
  );

  return ref;
};

/** The height a bottom sheet leaves free above it for a small video, or 0. */
export const useVideoRoomAboveSheet = (): number => {
  const isWanted = useFloatingVideo((state) => state.isWanted);
  const windowHeight = useWindowDimensions().height;
  const keyboardInset = useKeyboardInset();

  return resolveVideoRoomAboveSheet({ isWanted, keyboardInset, windowHeight });
};
