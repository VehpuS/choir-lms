import type { SheetMusicMark } from '@org/audio-library-models';

import { markPixels } from '../placing/mark-geometry';
import type { MarksMap } from '../placing/marks-map';

type ScrollingElement = {
  clientHeight: number;
  clientWidth: number;
  scrollLeft: number;
  scrollTop: number;
};

export type MarkRing = {
  dispose(): void;
  /** Keeps the mark in view after the document was laid out again. */
  follow(): void;
  /** The mark with a ring around it now. */
  id(): string | undefined;
  /** Scrolls to a mark and circles it for a moment. */
  pointOut(id: string): void;
};

/** How long a mark that was jumped to stays circled. */
const RING_MS = 2600;
// Nearer to the edge than this, a pin is half out of view.
const EDGE_PX = 32;

const isInView = (place: number, scroll: number, size: number) =>
  place >= scroll + EDGE_PX && place <= scroll + size - EDGE_PX;

/** Scrolls so that a mark shows, in the middle where it was out of view. */
const scrollToMark = (
  host: ScrollingElement,
  mark: SheetMusicMark | undefined,
  map: MarksMap,
): void => {
  const spot = mark && markPixels(mark, map)?.[0];

  if (!spot) {
    return;
  }

  if (!isInView(spot.x, host.scrollLeft, host.clientWidth)) {
    host.scrollLeft = spot.x - host.clientWidth / 2;
  }

  if (!isInView(spot.y, host.scrollTop, host.clientHeight)) {
    host.scrollTop = spot.y - host.clientHeight / 2;
  }
};

/** Points out the mark that a list jumped to. */
export const createMarkRing = (options: {
  getMap: () => MarksMap;
  getMarks: () => readonly SheetMusicMark[];
  host: ScrollingElement;
  /** Draws the marks again, with the ring or without it. */
  onChange: () => void;
  requestFrame: (run: () => void) => void;
}): MarkRing => {
  const { getMap, getMarks, host, onChange, requestFrame } = options;
  let ringedId: string | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const follow = () => {
    if (ringedId) {
      scrollToMark(
        host,
        getMarks().find(({ id }) => id === ringedId),
        getMap(),
      );
    }
  };
  const clear = () => {
    clearTimeout(timer);
    ringedId = undefined;
  };

  return {
    dispose: clear,
    follow,
    id: () => ringedId,
    pointOut: (id) => {
      clear();
      ringedId = id;
      onChange();
      // After a PDF's page was turned, which the same press asked for.
      requestFrame(follow);
      timer = setTimeout(() => {
        clear();
        onChange();
      }, RING_MS);
    },
  };
};
