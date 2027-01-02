import type { MarksMap } from '../placing/marks-map';
import { attachMarksInput, type MarksInput } from './attach-marks-input.web';
import type {
  MarksElement,
  MarksHostElement,
  MarksKeyEvent,
} from './marks-dom-types';
import {
  boxOfPress,
  finishPress,
  lineOfPress,
  previewMarks,
} from './finish-press';
import { handleMarksKey } from './marks-keys';
import {
  canGrabAt,
  continuePress,
  startPress,
  type MarksPress,
  type MarksPressContext,
} from './marks-press';
import type { MarksSurface } from './marks-surface-types';
import {
  MARKS_LAYER_ATTRIBUTE,
  MARK_ID_ATTRIBUTE,
  drawLiveMark,
  drawLiveStroke,
  drawMarks,
  drawSelectionBox,
} from './marks-svg';
import { tapMarks } from './marks-tap';
import { createMarkRing } from './mark-ring';
import { createTextMeasure } from './measure-mark-text.web';
import { isLineShape } from '../shapes/mark-shapes';

/** What is drawn under the marks: a score or a PDF. */
export type MarkedDocument = {
  marksMap(): MarksMap;
  onLayoutChange(listener: () => void): () => void;
};

export type MarksLayer = {
  dispose(): void;
  /** Fits the marks to the viewer again, after it changed size. */
  refit(): void;
  update(next: MarksSurface): void;
};

type PinEvent = {
  key?: string;
  preventDefault(): void;
  stopPropagation(): void;
  target: { closest(selector: string): PinElement | null };
};
type PinElement = { getAttribute(name: string): string | null };

const CURSORS = {
  comment: 'copy',
  eraser: 'cell',
  highlight: 'crosshair',
  pen: 'crosshair',
  select: 'default',
  shape: 'crosshair',
  text: 'text',
} as const;
/** What these draw lies over the marks, which stay as they are meanwhile. */
const LIVE_PRESSES: ReadonlySet<MarksPress['kind']> = new Set([
  'box',
  'line',
  'stroke',
]);
const PIN_SELECTOR = `[${MARK_ID_ATTRIBUTE}]`;

const requestFrame = (callback: () => void): void => {
  const request = (
    globalThis as { requestAnimationFrame?: (run: () => void) => unknown }
  ).requestAnimationFrame;

  if (request) {
    request(callback);
  } else {
    callback();
  }
};

/**
 * Draws the marks over a score or PDF, inside the element that scrolls it, and
 * turns presses on it into marks while annotating. While reading only comment
 * pins take a tap, so notes, staff names and a PDF's double tap work as before.
 */
export const attachMarksLayer = (options: {
  document: MarkedDocument;
  host: MarksHostElement;
  surface: MarksSurface;
}): MarksLayer => {
  const { document, host } = options;
  const page = host.ownerDocument;
  const measure = createTextMeasure(page);
  const layer = page.createElement('div');
  const marksElement = page.createElement('div');
  const liveElement = page.createElement('div');
  let { events, state } = options.surface;
  let map: MarksMap | undefined;
  let input: MarksInput | undefined;
  let press: MarksPress | undefined;
  let isFrameQueued = false;
  let isDisposed = false;

  const context = (): MarksPressContext => {
    map ??= document.marksMap();

    return { map, measure, state };
  };
  // A score can be smaller than the viewer, and its margin takes marks too.
  const sizeOf = ({ height, width }: MarksMap) => ({
    height: Math.max(height, host.clientHeight),
    width: Math.max(width, host.clientWidth),
  });

  // Clipped to the document: a wide highlight at a page's edge would otherwise
  // make the page scroll sideways.
  const fit = (element: MarksElement) => {
    const { height, width } = sizeOf(context().map);

    element.style.cssText = `position:absolute;left:0;top:0;overflow:hidden;width:${Math.floor(width)}px;height:${Math.floor(height)}px;`;
  };

  const draw = () => {
    const current = context();

    fit(marksElement);
    marksElement.innerHTML = drawMarks({
      ...sizeOf(current.map),
      canOpenComments: !state.isAnnotating,
      map: current.map,
      marks: previewMarks(current, press),
      measure,
      ringedId: ring.id(),
      hasHandles: !state.isSelectingSeveral && state.selectedIds.length === 1,
      selectedIds: state.isAnnotating ? state.selectedIds : [],
    });
  };
  const ring = createMarkRing({
    getMap: () => context().map,
    getMarks: () => state.marks,
    host,
    onChange: draw,
    requestFrame,
  });
  const liveMarkup = (): string => {
    const current = context();
    const size = sizeOf(current.map);
    const line = lineOfPress(current, press);
    const box = boxOfPress(press);

    if (line) {
      return drawLiveMark({ ...size, map: current.map, mark: line });
    }

    if (box) {
      return drawSelectionBox({ ...size, box });
    }

    const [first] = press?.kind === 'stroke' ? press.pixels : [];
    const anchor = first ? current.map.anchorAt(first) : null;

    return press?.kind === 'stroke' && anchor
      ? drawLiveStroke({
          ...size,
          color: state.color,
          kind: state.tool === 'highlight' ? 'highlight' : 'pen',
          pixels: press.pixels,
          widthPx: state.size * current.map.unitOf(anchor),
        })
      : '';
  };
  const drawLive = () => {
    fit(liveElement);
    liveElement.innerHTML = liveMarkup();
  };
  // Pointers report more often than the screen redraws.
  const drawSoon = () => {
    if (isFrameQueued) {
      return;
    }

    isFrameQueued = true;
    requestFrame(() => {
      isFrameQueued = false;

      if (isDisposed || !press) {
        return;
      }

      if (LIVE_PRESSES.has(press.kind)) {
        drawLive();
      } else {
        draw();
      }
    });
  };

  const onKeyDown = (event: MarksKeyEvent) =>
    handleMarksKey(event, context, state, events);

  const pinIdOf = (event: PinEvent) =>
    event.target.closest(PIN_SELECTOR)?.getAttribute(MARK_ID_ATTRIBUTE);
  const openPin = (event: PinEvent) => {
    const id = pinIdOf(event);

    if (id && !state.isAnnotating) {
      event.preventDefault();
      event.stopPropagation();
      events.onOpenComment(id);
    }
  };
  // Keeps the note under a pin from sounding.
  const keepFromScore = (event: PinEvent) => {
    if (!state.isAnnotating && pinIdOf(event)) {
      event.stopPropagation();
    }
  };

  const attachInput = () =>
    attachMarksInput(host, {
      canGrab: (spot) => canGrabAt(context(), spot),
      isDrawing: () =>
        state.tool === 'pen' ||
        state.tool === 'highlight' ||
        state.tool === 'eraser' ||
        (state.tool === 'shape' && isLineShape(state.shape)) ||
        (state.tool === 'select' && state.isSelectingSeveral),
      onCancel: () => {
        press = undefined;
        drawLive();
        draw();
      },
      onEnd: () => {
        const finished = press;

        if (finished) {
          finishPress(context(), finished, events);
          press = undefined;
          // A stroke stays drawn until the finished mark takes its place.
          requestFrame(() => {
            if (!isDisposed) {
              drawLive();
              draw();
            }
          });
        }
      },
      onMove: (spots) => {
        press = spots.reduce<MarksPress | undefined>(
          (current, spot) => current && continuePress(context(), current, spot),
          press,
        );
        drawSoon();
      },
      onStart: (spot) => {
        press = startPress(context(), spot);
        drawSoon();
      },
      onTap: (spot, isAdding) => tapMarks(context(), spot, isAdding, events),
    });

  const applyMode = () => {
    if (state.isAnnotating) {
      input ??= attachInput();
      input.update();
      host.style.cursor = CURSORS[state.tool];
    } else {
      input?.detach();
      input = undefined;
    }
  };

  layer.setAttribute(MARKS_LAYER_ATTRIBUTE, '');
  // No stacking order of its own: a highlight has to blend with the notes.
  layer.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;';
  [marksElement, liveElement].forEach((element) =>
    (layer as MarksElement & { appendChild(child: unknown): void }).appendChild(
      element,
    ),
  );
  layer.addEventListener('click', openPin);
  layer.addEventListener('pointerdown', keepFromScore);
  layer.addEventListener('keydown', (event: PinEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      openPin(event);
    }
  });
  host.appendChild(layer);
  page.addEventListener('keydown', onKeyDown, { capture: true });

  const refit = () => {
    // OpenSheetMusicDisplay empties the element it draws a short score in.
    if (layer.parentNode !== host) {
      host.appendChild(layer);
    }

    map = undefined;
    draw();

    // Its part was shown again, or its bars only now have their real width.
    ring.follow();
  };
  const stopListening = document.onLayoutChange(refit);

  applyMode();
  draw();

  return {
    dispose() {
      isDisposed = true;
      ring.dispose();
      stopListening();
      input?.detach();
      page.removeEventListener('keydown', onKeyDown, { capture: true });
      layer.remove();
    },
    refit,
    update(next) {
      const before = state;

      ({ events, state } = next);

      if (
        before.isAnnotating !== state.isAnnotating ||
        before.tool !== state.tool ||
        before.shape !== state.shape ||
        before.isSelectingSeveral !== state.isSelectingSeveral
      ) {
        applyMode();
      }

      if (
        before.marks !== state.marks ||
        before.selectedIds !== state.selectedIds ||
        before.isSelectingSeveral !== state.isSelectingSeveral ||
        before.isAnnotating !== state.isAnnotating
      ) {
        draw();
        drawLive();
      }

      if (
        state.pointedOut &&
        state.pointedOut.token !== before.pointedOut?.token
      ) {
        ring.pointOut(state.pointedOut.id);
      }
    },
  };
};
