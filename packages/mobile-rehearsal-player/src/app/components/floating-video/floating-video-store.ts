import { useSyncExternalStore } from 'react';

import type { VideoBox, VideoSurfaceKind } from './floating-video-model';

/**
 * What the small video player and everything that opens over the shell need to
 * know about each other (youtube-small-player design 2 and 4). It lives in
 * shared components, not with YouTube, because sheets and viewers of every
 * feature report here.
 */

export type VideoSurface = {
  id: number;
  kind: VideoSurfaceKind;
  /** A popover's place on the page; null before it is laid out. */
  getBox?: () => VideoBox | null;
};

export type FloatingVideoState = {
  /** A video plays that must stay in sight when the full player is not. */
  isWanted: boolean;
  /** What is open over the shell, in the order it opened. */
  surfaces: readonly VideoSurface[];
  /**
   * The small player's distance from the bottom of the shell's content; null
   * when it is not there.
   */
  cornerBottom: number | null;
};

const INITIAL: FloatingVideoState = {
  cornerBottom: null,
  isWanted: false,
  surfaces: [],
};

let current = INITIAL;
let nextId = 1;
const listeners = new Set<() => void>();

const publish = (next: FloatingVideoState) => {
  current = next;
  listeners.forEach((listener) => {
    listener();
  });
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const getFloatingVideoState = () => current;

export const setFloatingVideoWanted = (isWanted: boolean) => {
  if (current.isWanted !== isWanted) {
    publish({ ...current, isWanted });
  }
};

export const setFloatingVideoCornerBottom = (cornerBottom: number | null) => {
  if (current.cornerBottom !== cornerBottom) {
    publish({ ...current, cornerBottom });
  }
};

/** Records something open over the shell; call the result when it closes. */
export const openVideoSurface = (surface: Omit<VideoSurface, 'id'>) => {
  const id = nextId;

  nextId += 1;
  publish({ ...current, surfaces: [...current.surfaces, { ...surface, id }] });

  return () => {
    publish({
      ...current,
      surfaces: current.surfaces.filter((open) => open.id !== id),
    });
  };
};

/** The last thing opened, which decides where the video goes. */
export const getTopVideoSurface = ({
  surfaces,
}: FloatingVideoState): VideoSurface | null =>
  surfaces[surfaces.length - 1] ?? null;

/** Reads one value of the store; `select` must return a stable value. */
export const useFloatingVideo = <Value>(
  select: (state: FloatingVideoState) => Value,
): Value => {
  const read = () => select(current);

  return useSyncExternalStore(subscribe, read, read);
};

/** Puts the store back as it starts (tests). */
export const resetFloatingVideoStore = () => {
  publish(INITIAL);
};
