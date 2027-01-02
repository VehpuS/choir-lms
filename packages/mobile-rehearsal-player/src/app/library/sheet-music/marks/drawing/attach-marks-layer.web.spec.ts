import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildCommentMark, buildStrokeMark } from '../mark-test-fixtures.js';
import { createPageMarksMap } from '../placing/page-marks-map.js';
import { attachMarksLayer } from './attach-marks-layer.web.js';
import type { MarksHostElement } from './marks-dom-types.js';
import type { MarksSurface, MarksSurfaceState } from './marks-surface-types.js';

type Handler = (event: unknown) => void;

const createElement = () => ({
  addEventListener(type: string, listener: Handler) {
    this.handlers.set(type, listener);
  },
  appendChild(child: { parentNode?: unknown }) {
    this.children.push(child);
    child.parentNode = this;
  },
  children: [] as unknown[],
  getContext: () => null,
  handlers: new Map<string, Handler>(),
  innerHTML: '',
  parentNode: undefined as unknown,
  remove() {
    this.parentNode = undefined;
  },
  setAttribute: () => undefined,
  style: { cssText: '' },
});
type FakeElement = ReturnType<typeof createElement>;

const LINE = buildStrokeMark({
  anchor: { kind: 'page', page: 0 },
  color: '#123456',
  id: 'line',
  points: [
    [0.25, 0.25],
    [0.5, 0.25],
  ],
});

const setUp = (state: Partial<MarksSurfaceState> = {}) => {
  const log: unknown[] = [];
  const page = {
    ...createElement(),
    createElement,
    removeEventListener: () => undefined,
  };
  const host = {
    ...createElement(),
    clientHeight: 300,
    clientWidth: 400,
    getBoundingClientRect: () => ({ left: 0, top: 0 }),
    ownerDocument: page,
    removeEventListener(type: string) {
      this.handlers.delete(type);
    },
    scrollLeft: 0,
    scrollTop: 0,
    setPointerCapture: () => undefined,
    style: { cssText: '', cursor: '', scrollSnapType: '', touchAction: '' },
  };
  const surface: MarksSurface = {
    events: {
      onAdd: (mark) => log.push(['add', mark.kind]),
      onChange: (mark) => log.push(['change', mark.id]),
      onErase: (ids) => log.push(['erase', ...ids]),
      onOpenComment: (id) => log.push(['open', id]),
      onPlace: (kind, { at }) => log.push(['place', kind, at]),
      onRedo: () => log.push('redo'),
      onSelect: (id) => log.push(['select', id]),
      onUndo: () => log.push('undo'),
    },
    state: {
      color: '#d92d20',
      isAnnotating: false,
      isBusy: false,
      marks: [LINE],
      selectedId: undefined,
      shape: 'line',
      size: 3,
      tool: 'pen',
      ...state,
    },
  };
  let scale = 1;
  let onLayout = () => undefined as void;
  const surfaceHost = host as typeof host & { children: FakeElement[] };
  const layer = attachMarksLayer({
    document: {
      marksMap: () =>
        createPageMarksMap({
          boxes: [{ height: 600 * scale, left: 0, top: 0, width: 400 * scale }],
          height: 600 * scale,
          width: 400 * scale,
        }),
      onLayoutChange: (listener) => {
        onLayout = listener;

        return () => undefined;
      },
    },
    host: host as unknown as MarksHostElement,
    surface,
  });
  const element = surfaceHost.children[0] as FakeElement;
  const [marks, live] = element.children as [FakeElement, FakeElement];

  return {
    /** Lays the score out again the way OpenSheetMusicDisplay does. */
    emptyAndLayOut: () => {
      host.children.length = 0;
      element.parentNode = undefined;
      onLayout();
    },
    host,
    layer,
    live,
    log,
    marks,
    pressKey: (key: string) =>
      page.handlers.get('keydown')?.({
        key,
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
        target: null,
      }),
    tapPin: (id: string) =>
      element.handlers.get('click')?.({
        preventDefault: () => undefined,
        stopPropagation: () => undefined,
        target: { closest: () => ({ getAttribute: () => id }) },
      }),
    touch: (type: string, clientX: number, clientY: number) =>
      host.handlers.get(type)?.({
        button: 0,
        clientX,
        clientY,
        pointerId: 1,
        pointerType: 'mouse',
        preventDefault: () => undefined,
      }),
    update: (next: Partial<MarksSurfaceState>) =>
      layer.update({ ...surface, state: { ...surface.state, ...next } }),
    zoom: (next: number) => {
      scale = next;
      onLayout();
    },
  };
};

describe('attachMarksLayer', () => {
  it('draws the marks again when the document is laid out again', () => {
    const { marks, zoom } = setUp();

    assert.ok(marks.innerHTML.includes('M100 100L200 100'));
    zoom(2);
    assert.ok(marks.innerHTML.includes('M200 200L400 200'));
  });

  it('leaves presses alone while reading, and opens a tapped comment', () => {
    const { host, log, tapPin } = setUp({
      marks: [buildCommentMark({ id: 'pin' })],
    });

    assert.equal(host.handlers.has('pointerdown'), false);
    tapPin('pin');
    assert.deepEqual(log, [['open', 'pin']]);
  });

  it('draws with the pen while annotating, and shows the stroke on the way', () => {
    const { live, log, touch, update } = setUp();

    update({ isAnnotating: true });
    touch('pointerdown', 10, 10);
    touch('pointermove', 60, 10);
    assert.ok(live.innerHTML.includes('M10 10L60 10'));
    touch('pointerup', 60, 10);

    assert.deepEqual(log, [['add', 'pen']]);
    assert.equal(live.innerHTML, '');
  });

  it('puts a breath mark down with a tap, and draws a hairpin with a drag', () => {
    const { live, log, touch, update } = setUp({
      isAnnotating: true,
      shape: 'breath',
      tool: 'shape',
    });

    touch('pointerdown', 100, 200);
    touch('pointerup', 100, 200);
    update({ isAnnotating: true, shape: 'crescendo', tool: 'shape' });
    touch('pointerdown', 40, 200);
    touch('pointermove', 140, 200);
    assert.ok(live.innerHTML.includes('L40 200'));
    touch('pointerup', 140, 200);

    assert.deepEqual(log, [
      ['add', 'symbol'],
      ['add', 'line'],
    ]);
    assert.equal(live.innerHTML, '');
  });

  it('asks for words where the text tool tapped', () => {
    const { log, touch } = setUp({ isAnnotating: true, tool: 'text' });

    touch('pointerdown', 100, 200);
    touch('pointerup', 100, 200);

    assert.deepEqual(log, [['place', 'text', [0.25, 0.5]]]);
  });

  it('selects by a tap and nudges the selected mark with the keyboard', () => {
    const { log, pressKey, touch, update } = setUp({
      isAnnotating: true,
      tool: 'select',
    });

    touch('pointerdown', 150, 100);
    touch('pointerup', 150, 100);
    touch('pointerdown', 10, 500);
    touch('pointerup', 10, 500);
    pressKey('ArrowLeft');
    update({ isAnnotating: true, selectedId: 'line', tool: 'select' });
    pressKey('ArrowLeft');
    pressKey('Delete');
    update({
      isAnnotating: true,
      isBusy: true,
      selectedId: 'line',
      tool: 'select',
    });
    pressKey('Delete');

    assert.deepEqual(log, [
      ['select', 'line'],
      ['select', undefined],
      ['change', 'line'],
      ['erase', 'line'],
    ]);
  });

  it('comes back when drawing the score again emptied its element', () => {
    const { emptyAndLayOut, host, layer, marks } = setUp();

    emptyAndLayOut();

    assert.equal(host.children.length, 1);
    assert.match(marks.innerHTML, /<path/);
    layer.dispose();
  });
});
