// The app's TypeScript config carries no DOM library, so the slice of the DOM
// that drawing and marking use is described structurally.

export type MarksElement = {
  addEventListener(type: string, listener: (event: never) => void): void;
  innerHTML: string;
  parentNode?: unknown;
  remove(): void;
  setAttribute(name: string, value: string): void;
  style: { cssText: string };
};

export type MarksPointerEvent = {
  button: number;
  clientX: number;
  clientY: number;
  getCoalescedEvents?(): { clientX: number; clientY: number }[];
  pointerId: number;
  pointerType: string;
  preventDefault(): void;
  shiftKey?: boolean;
};

export type MarksTouchEvent = {
  preventDefault(): void;
  touches: ArrayLike<{ clientX: number; clientY: number }>;
};

export type MarksKeyTarget = {
  getAttribute?(name: string): string | null;
  isContentEditable?: boolean;
  tagName?: string;
};

export type MarksKeyEvent = {
  ctrlKey: boolean;
  key: string;
  metaKey: boolean;
  preventDefault(): void;
  shiftKey: boolean;
  stopPropagation(): void;
  target: MarksKeyTarget | null;
};

type ListenerOptions = { capture?: boolean; passive?: boolean };

export type MarksHostElement = {
  addEventListener(
    type: string,
    listener: (event: never) => void,
    options?: ListenerOptions,
  ): void;
  appendChild(child: unknown): unknown;
  clientHeight: number;
  clientWidth: number;
  getBoundingClientRect(): { left: number; top: number };
  ownerDocument: {
    addEventListener(
      type: string,
      listener: (event: never) => void,
      options?: ListenerOptions,
    ): void;
    createElement(tag: 'div'): MarksElement;
    removeEventListener(
      type: string,
      listener: (event: never) => void,
      options?: ListenerOptions,
    ): void;
  };
  removeEventListener(type: string, listener: (event: never) => void): void;
  scrollLeft: number;
  scrollTop: number;
  setPointerCapture(pointerId: number): void;
  style: {
    cursor: string;
    scrollSnapType: string;
    touchAction: string;
    userSelect: string;
    webkitTouchCallout?: string;
    webkitUserSelect?: string;
  };
};
