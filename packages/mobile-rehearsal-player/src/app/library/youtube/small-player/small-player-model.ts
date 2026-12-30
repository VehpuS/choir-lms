import {
  FLOATING_VIDEO_ROOM,
  type VideoSurfaceKind,
} from '../../../components/floating-video/floating-video-model';

/**
 * How the small player shows (youtube-small-player design 4), leaving popovers
 * aside:
 * - `corner`: over the shell's content, where it can be dragged;
 * - `above-sheet` and `beside-sheet`: over a sheet's backdrop, clear of it;
 * - `window` and `window-top`: over a viewer, where it can be dragged;
 * - `wait`: no room, so the video is put away and pauses until there is;
 * - `none`: another slot shows the video, or there is none to show.
 */
export type SmallPlayerMode =
  | 'above-sheet'
  | 'beside-sheet'
  | 'corner'
  | 'none'
  | 'wait'
  | 'window'
  | 'window-top';

export const resolveSmallPlayerMode = ({
  hasOwnSlot,
  isWanted,
  roomAboveSheet,
  surface,
}: {
  /** The playback screen or the side pane shows the video. */
  hasOwnSlot: boolean;
  isWanted: boolean;
  /** 0 when a sheet has no room to leave. */
  roomAboveSheet: number;
  /** What is open over the shell, last opened, popovers aside. */
  surface: Exclude<VideoSurfaceKind, 'popover'> | null;
}): SmallPlayerMode => {
  // Even on the playback screen, whose slot this covers.
  if (surface === 'blocking') {
    return 'wait';
  }

  if (!isWanted) {
    return 'none';
  }

  switch (surface) {
    case 'sheet':
      return roomAboveSheet >= FLOATING_VIDEO_ROOM ? 'above-sheet' : 'wait';
    case 'side-sheet':
      return 'beside-sheet';
    case 'viewer':
      return 'window';
    case 'keyboard':
      return 'window-top';
    default:
      return hasOwnSlot ? 'none' : 'corner';
  }
};

type Queue = readonly { id: string }[] | null;

/**
 * Whether a new item came from the queue moving on, and not from the person
 * starting something: the queue is the same list as before
 * (youtube-small-player design 7).
 */
export const isQueueAdvance = (before: Queue, now: Queue) =>
  now !== null && now === before;
