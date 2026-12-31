import type { ReactNode } from 'react';

// A header that pins under a screen's top while its owner sits deep inside
// the screen's ScrollView. The owner (a `StickyHeaderSlot`) publishes what
// pins and how to measure its place; the screen (`useStickyHeaderTracking`
// and `StickyHeaderHost`) decides when it pins and renders it. A tiny
// external store keeps either side from re-rendering the other's tree, as the
// pinned bulk-action bar does. Each scrolling screen has its own store
// (`useStickyHeaderTracking` makes it): the Library and Add stay mounted
// together, so a shared one would mix up their headers.

type Listener = () => void;

export type StickyHeaderMeasure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

export type StickyHeaderSnapshot = {
  /** What the host shows while pinned. */
  content: ReactNode | null;
  isPinned: boolean;
};

export type StickyHeaderStore = {
  getMeasure: () => StickyHeaderMeasure | null;
  getSnapshot: () => StickyHeaderSnapshot;
  /** The slot moved or resized, so its place in the content may have changed. */
  notifyLayout: () => void;
  setContent: (content: ReactNode | null) => void;
  setMeasure: (measure: StickyHeaderMeasure | null) => void;
  setPinned: (isPinned: boolean) => void;
  subscribe: (listener: Listener) => () => void;
  subscribeLayout: (listener: Listener) => () => void;
};

const EMPTY_SNAPSHOT: StickyHeaderSnapshot = { content: null, isPinned: false };

const addListener = (listeners: Set<Listener>, listener: Listener) => {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
};

export const createStickyHeaderStore = (): StickyHeaderStore => {
  let snapshot = EMPTY_SNAPSHOT;
  let measure: StickyHeaderMeasure | null = null;
  const listeners = new Set<Listener>();
  const layoutListeners = new Set<Listener>();

  const publish = (next: StickyHeaderSnapshot) => {
    snapshot = next;
    listeners.forEach((listener) => {
      listener();
    });
  };
  const notifyLayout = () => {
    layoutListeners.forEach((listener) => {
      listener();
    });
  };

  return {
    getMeasure: () => measure,
    getSnapshot: () => snapshot,
    notifyLayout,
    setContent: (content) => {
      if (content === snapshot.content) {
        return;
      }

      publish({ ...snapshot, content });
    },
    setMeasure: (next) => {
      if (next === measure) {
        return;
      }

      measure = next;
      notifyLayout();
    },
    setPinned: (isPinned) => {
      if (isPinned === snapshot.isPinned) {
        return;
      }

      publish({ ...snapshot, isPinned });
    },
    subscribe: (listener) => addListener(listeners, listener),
    subscribeLayout: (listener) => addListener(layoutListeners, listener),
  };
};
