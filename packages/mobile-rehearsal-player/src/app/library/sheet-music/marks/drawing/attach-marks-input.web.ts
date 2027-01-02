import { meanBy } from 'es-toolkit';

import type { PixelPoint } from '../placing/marks-map';
import type {
  MarksHostElement,
  MarksPointerEvent,
  MarksTouchEvent,
} from './marks-dom-types';

/** What a press on the page does. All spots are in the scrolled content. */
export type MarksInputHandlers = {
  /** A press at this spot holds something, so it must not scroll. */
  canGrab: (spot: PixelPoint) => boolean;
  /** One finger draws, so the page scrolls with two. */
  isDrawing: () => boolean;
  onCancel: () => void;
  onEnd: () => void;
  onMove: (spots: readonly PixelPoint[]) => void;
  onStart: (spot: PixelPoint) => void;
  /** `isAdding`: Shift was held, so the tap adds to what is selected. */
  onTap: (spot: PixelPoint, isAdding: boolean) => void;
};

export type MarksInput = {
  detach(): void;
  /** Follows a change of tool: who scrolls, the browser or this. */
  update(): void;
};

// A finger that moves further than this is scrolling, not tapping.
const TAP_SLOP_PX = 10;
const LEFT_BUTTON = 0;
const NO_BROWSER_GESTURES = 'none';
const NO_SNAPPING = '';

/**
 * Turns pointers into drawing, tapping and scrolling while annotating. One
 * finger draws and two scroll; once a stylus was used, only it draws, so a hand
 * resting on the page moves nothing but the page. Where nothing is drawn the
 * browser scrolls as always, except from a spot that `canGrab` claims.
 */
export const attachMarksInput = (
  host: MarksHostElement,
  handlers: MarksInputHandlers,
): MarksInput => {
  const previousStyle = {
    cursor: host.style.cursor,
    touchAction: host.style.touchAction,
    userSelect: host.style.userSelect,
    webkitTouchCallout: host.style.webkitTouchCallout,
    webkitUserSelect: host.style.webkitUserSelect,
  };
  const touches = new Map<number, PixelPoint>();
  let drawing: { isPen: boolean; pointerId: number } | undefined;
  let tap: { from: PixelPoint; pointerId: number } | undefined;
  let pan: { middle: PixelPoint; snapType: string } | undefined;
  let hasPen = false;

  const spotOf = (point: { clientX: number; clientY: number }): PixelPoint => {
    const { left, top } = host.getBoundingClientRect();

    return {
      x: point.clientX - left + host.scrollLeft,
      y: point.clientY - top + host.scrollTop,
    };
  };
  const middleOfTouches = (): PixelPoint => ({
    x: meanBy([...touches.values()], ({ x }) => x),
    y: meanBy([...touches.values()], ({ y }) => y),
  });
  const cancelPress = () => {
    tap = undefined;

    if (drawing) {
      drawing = undefined;
      handlers.onCancel();
    }
  };
  const startPan = () => {
    pan = {
      middle: middleOfTouches(),
      snapType: pan?.snapType ?? host.style.scrollSnapType,
    };
    // Snapping pages would pull back every small step of the pan.
    host.style.scrollSnapType = NO_SNAPPING;
  };
  const endPan = () => {
    // A pinch meanwhile may have set the snapping its zoom needs.
    if (pan && host.style.scrollSnapType === NO_SNAPPING) {
      host.style.scrollSnapType = pan.snapType;
    }

    pan = undefined;
  };

  const onPointerDown = (event: MarksPointerEvent) => {
    const isTouch = event.pointerType === 'touch';

    if (event.pointerType === 'pen') {
      hasPen = true;
      // The hand that came down with the stylus is not scrolling.
      touches.clear();
      endPan();
    }

    if (isTouch) {
      if (drawing?.isPen) {
        return;
      }

      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });

      const wasPressing = drawing !== undefined;
      const isSecondFinger = touches.size > 1;

      if (isSecondFinger) {
        cancelPress();
      }

      if (
        (isSecondFinger && (wasPressing || pan || handlers.isDrawing())) ||
        (hasPen && handlers.isDrawing())
      ) {
        startPan();
      }

      if (isSecondFinger || pan) {
        return;
      }
    } else if (event.button !== LEFT_BUTTON) {
      return;
    }

    const spot = spotOf(event);

    if (handlers.isDrawing() || handlers.canGrab(spot)) {
      drawing = {
        isPen: event.pointerType === 'pen',
        pointerId: event.pointerId,
      };
      host.setPointerCapture(event.pointerId);
      event.preventDefault();
      handlers.onStart(spot);

      return;
    }

    tap = {
      from: { x: event.clientX, y: event.clientY },
      pointerId: event.pointerId,
    };
  };

  const onPointerMove = (event: MarksPointerEvent) => {
    if (touches.has(event.pointerId)) {
      touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }

    if (pan) {
      if (touches.has(event.pointerId)) {
        const middle = middleOfTouches();

        host.scrollLeft -= middle.x - pan.middle.x;
        host.scrollTop -= middle.y - pan.middle.y;
        pan = { ...pan, middle };
      }

      return;
    }

    if (drawing?.pointerId === event.pointerId) {
      const steps = event.getCoalescedEvents?.() ?? [];

      handlers.onMove((steps.length > 0 ? steps : [event]).map(spotOf));

      return;
    }

    if (
      tap?.pointerId === event.pointerId &&
      Math.hypot(event.clientX - tap.from.x, event.clientY - tap.from.y) >
        TAP_SLOP_PX
    ) {
      tap = undefined;
    }
  };

  const onPointerUp = (event: MarksPointerEvent) => {
    touches.delete(event.pointerId);

    if (touches.size === 0) {
      endPan();
    } else if (pan) {
      // The finger that stays carries on from where it is.
      startPan();
    }

    if (drawing?.pointerId === event.pointerId) {
      drawing = undefined;
      handlers.onEnd();
    } else if (tap?.pointerId === event.pointerId) {
      tap = undefined;
      handlers.onTap(spotOf(event), event.shiftKey === true);
    }
  };

  const onPointerCancel = (event: MarksPointerEvent) => {
    touches.delete(event.pointerId);

    if (touches.size === 0) {
      endPan();
    }

    if (
      drawing?.pointerId === event.pointerId ||
      tap?.pointerId === event.pointerId
    ) {
      cancelPress();
    }
  };

  // The browser decides whether a touch scrolls as it starts, before the
  // pointer's own event could say that this one moves a mark.
  const onTouchStart = (event: MarksTouchEvent) => {
    const touch = event.touches[0];

    if (touch && !handlers.isDrawing() && handlers.canGrab(spotOf(touch))) {
      event.preventDefault();
    }
  };

  const update = () => {
    host.style.touchAction = handlers.isDrawing()
      ? NO_BROWSER_GESTURES
      : previousStyle.touchAction;
  };

  host.style.userSelect = 'none';
  host.style.webkitUserSelect = 'none';
  host.style.webkitTouchCallout = 'none';
  update();

  const listeners: [string, (event: never) => void, { passive: boolean }?][] = [
    ['pointerdown', onPointerDown],
    ['pointermove', onPointerMove],
    ['pointerup', onPointerUp],
    ['pointercancel', onPointerCancel],
    ['touchstart', onTouchStart, { passive: false }],
  ];

  listeners.forEach(([type, listener, options]) =>
    host.addEventListener(type, listener, options),
  );

  return {
    detach() {
      cancelPress();
      endPan();
      listeners.forEach(([type, listener]) =>
        host.removeEventListener(type, listener),
      );
      Object.assign(host.style, previousStyle);
    },
    update,
  };
};
