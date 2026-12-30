/**
 * Where a small video that must stay in sight can go while something is open
 * over the shell (youtube-small-player design 3 and 4). Pure geometry, in
 * points, so every rule is checked without a browser.
 */

export type VideoBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

/**
 * What is open, by how it leaves room for the video:
 * - `sheet`: a bottom sheet or dialog; the video goes above it;
 * - `side-sheet`: a panel on the trailing edge; the video goes beside it;
 * - `viewer`: fills the window; the video stays in a corner over it;
 * - `keyboard`: the full-screen piano; the video keeps to the top;
 * - `popover`: a small menu; the video only moves when the two overlap;
 * - `blocking`: leaves no room, so the video waits.
 */
export type VideoSurfaceKind =
  | 'sheet'
  | 'side-sheet'
  | 'viewer'
  | 'keyboard'
  | 'popover'
  | 'blocking';

/** YouTube's least height for its player, and the small player's height. */
export const FLOATING_VIDEO_HEIGHT = 200;
const PHONE_VIDEO_WIDTH = 200;
/** 16:9 at the least height. */
const WIDE_VIDEO_WIDTH = 356;
const WIDE_VIDEO_MIN_WINDOW = { height: 600, width: 700 };

/** The strip of buttons beside the video, and the gap between them. */
export const FLOATING_VIDEO_STRIP_WIDTH = 44;
export const FLOATING_VIDEO_GAP = 4;
/** The room between the video and the edges, or a sheet. */
export const FLOATING_VIDEO_MARGIN = 8;

/** The height a sheet leaves free above it for the video. */
export const FLOATING_VIDEO_ROOM =
  FLOATING_VIDEO_HEIGHT + 2 * FLOATING_VIDEO_MARGIN;
/** A sheet needs at least this much under the video, or the video waits. */
const MIN_SHEET_HEIGHT = 220;

type WindowSize = { height: number; width: number };

export const getFloatingVideoWidth = ({ height, width }: WindowSize) =>
  width >= WIDE_VIDEO_MIN_WINDOW.width && height >= WIDE_VIDEO_MIN_WINDOW.height
    ? WIDE_VIDEO_WIDTH
    : PHONE_VIDEO_WIDTH;

/** The video, the gap and the strip together. */
export const getFloatingFrameWidth = (window: WindowSize) =>
  getFloatingVideoWidth(window) +
  FLOATING_VIDEO_GAP +
  FLOATING_VIDEO_STRIP_WIDTH;

/**
 * How much room a bottom sheet leaves above it: none without a video to show,
 * and none where a soft keyboard would leave the sheet too little.
 */
export const resolveVideoRoomAboveSheet = ({
  isWanted,
  keyboardInset,
  windowHeight,
}: {
  isWanted: boolean;
  keyboardInset: number;
  windowHeight: number;
}): number =>
  isWanted &&
  windowHeight - keyboardInset >= FLOATING_VIDEO_ROOM + MIN_SHEET_HEIGHT
    ? FLOATING_VIDEO_ROOM
    : 0;

export const doBoxesOverlap = (a: VideoBox, b: VideoBox) =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height;

/**
 * Where the video goes while a popover is open: `stay` where it is when the
 * two do not overlap, the first corner of the area that is free, or `wait`.
 */
export const resolvePlaceBesidePopover = ({
  area,
  current,
  frameWidth,
  popover,
}: {
  area: VideoBox;
  /** The video (with its strip) as it shows now; null when it does not. */
  current: VideoBox | null;
  frameWidth: number;
  popover: VideoBox;
}): 'stay' | 'wait' | VideoBox => {
  if (!current || !doBoxesOverlap(current, popover)) {
    return 'stay';
  }

  const left = area.left + FLOATING_VIDEO_MARGIN;
  const right = area.left + area.width - frameWidth - FLOATING_VIDEO_MARGIN;
  const top = area.top + FLOATING_VIDEO_MARGIN;
  const bottom =
    area.top + area.height - FLOATING_VIDEO_HEIGHT - FLOATING_VIDEO_MARGIN;

  if (right < area.left || bottom < area.top) {
    return 'wait';
  }

  const corners = [
    { left, top },
    { left, top: bottom },
    { left: right, top },
    { left: right, top: bottom },
  ].map((corner) => ({
    ...corner,
    height: FLOATING_VIDEO_HEIGHT,
    width: frameWidth,
  }));

  return corners.find((corner) => !doBoxesOverlap(corner, popover)) ?? 'wait';
};

/**
 * How far from the bottom a toast sits so the video in the corner does not
 * cover it: its usual place, or just above the video when that is in the way.
 */
export const resolveToastBottom = ({
  toastBottom,
  toastRoom,
  videoBottom,
}: {
  toastBottom: number;
  /** A generous height for the toast itself. */
  toastRoom: number;
  /** The video's distance from the bottom; null when none is in the corner. */
  videoBottom: number | null;
}) =>
  videoBottom !== null && videoBottom < toastBottom + toastRoom
    ? Math.max(
        toastBottom,
        videoBottom + FLOATING_VIDEO_HEIGHT + FLOATING_VIDEO_MARGIN,
      )
    : toastBottom;
