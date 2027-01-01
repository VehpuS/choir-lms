import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { attachMarksInput } from './attach-marks-input.web.js';
import type { MarksHostElement } from './marks-dom-types.js';

type Handler = (event: Record<string, unknown>) => void;
type Press = { id?: number; type?: 'mouse' | 'pen' | 'touch' };

const setUp = (options: { grabs?: boolean; isDrawing?: boolean } = {}) => {
  const handlers = new Map<string, Handler>();
  const log: string[] = [];
  const mode = { isDrawing: options.isDrawing ?? true };
  const host = {
    addEventListener: (type: string, listener: unknown) =>
      handlers.set(type, listener as Handler),
    getBoundingClientRect: () => ({ left: 10, top: 20 }),
    removeEventListener: (type: string) => handlers.delete(type),
    scrollLeft: 100,
    scrollTop: 200,
    setPointerCapture: () => undefined,
    style: {
      cursor: '',
      scrollSnapType: 'x mandatory',
      touchAction: 'pan-x pan-y',
      userSelect: '',
    },
  };
  const input = attachMarksInput(host as unknown as MarksHostElement, {
    canGrab: () => options.grabs === true,
    isDrawing: () => mode.isDrawing,
    onCancel: () => log.push('cancel'),
    onEnd: () => log.push('end'),
    onMove: (spots) => log.push(`move ${spots.map(({ x, y }) => `${x},${y}`)}`),
    onStart: ({ x, y }) => log.push(`start ${x},${y}`),
    onTap: ({ x, y }) => log.push(`tap ${x},${y}`),
  });
  const fire = (
    type: string,
    clientX: number,
    clientY: number,
    { id = 1, type: pointerType = 'touch' }: Press = {},
  ) => {
    let isPrevented = false;

    handlers.get(type)?.({
      button: 0,
      clientX,
      clientY,
      pointerId: id,
      pointerType,
      preventDefault: () => {
        isPrevented = true;
      },
      touches: [{ clientX, clientY }],
    });

    return isPrevented;
  };

  return { fire, host, input, log, mode };
};

describe('attachMarksInput', () => {
  it('draws with one finger, in the scrolled content', () => {
    const { fire, host, log } = setUp();

    fire('pointerdown', 10, 20);
    fire('pointermove', 15, 25);
    fire('pointerup', 15, 25);

    assert.deepEqual(log, ['start 100,200', 'move 105,205', 'end']);
    assert.equal(host.style.touchAction, 'none');
  });

  it('scrolls with two fingers, and draws nothing', () => {
    const { fire, host, log } = setUp();

    fire('pointerdown', 50, 50);
    fire('pointerdown', 70, 50, { id: 2 });
    fire('pointermove', 30, 40);
    fire('pointermove', 50, 40, { id: 2 });

    assert.deepEqual(log, ['start 140,230', 'cancel']);
    assert.equal(host.scrollLeft, 120);
    assert.equal(host.scrollTop, 210);
    assert.equal(host.style.scrollSnapType, '');

    fire('pointerup', 30, 40);
    fire('pointermove', 90, 90, { id: 2 });
    fire('pointerup', 90, 90, { id: 2 });

    // The finger that stayed scrolled on; it did not draw.
    assert.deepEqual(log, ['start 140,230', 'cancel']);
    assert.equal(host.style.scrollSnapType, 'x mandatory');
  });

  it('lets a finger scroll once a stylus draws', () => {
    const { fire, host, log } = setUp();

    fire('pointerdown', 10, 20, { type: 'pen' });
    fire('pointerdown', 200, 200, { id: 2 });
    fire('pointermove', 210, 210, { id: 2 });
    fire('pointerup', 10, 20, { type: 'pen' });
    fire('pointerup', 210, 210, { id: 2 });

    // The hand resting beside the stylus did nothing at all.
    assert.deepEqual(log, ['start 100,200', 'end']);
    assert.equal(host.scrollLeft, 100);

    fire('pointerdown', 50, 50, { id: 3 });
    fire('pointermove', 40, 50, { id: 3 });

    assert.deepEqual(log, ['start 100,200', 'end']);
    assert.equal(host.scrollLeft, 110);
  });

  it('taps where nothing is drawn, but not when the finger scrolled', () => {
    const { fire, host, log } = setUp({ isDrawing: false });

    assert.equal(host.style.touchAction, 'pan-x pan-y');
    fire('pointerdown', 10, 20);
    fire('pointerup', 12, 21);
    fire('pointerdown', 10, 20);
    fire('pointermove', 40, 20);
    fire('pointerup', 40, 20);

    assert.deepEqual(log, ['tap 102,201']);
  });

  it('keeps the browser from scrolling only where a mark is held', () => {
    assert.equal(
      setUp({ grabs: true, isDrawing: false }).fire('touchstart', 10, 20),
      true,
    );
    assert.equal(setUp({ isDrawing: false }).fire('touchstart', 10, 20), false);
  });

  it('follows a change of tool and leaves the page as it was', () => {
    const { host, input, mode } = setUp();

    mode.isDrawing = false;
    input.update();
    assert.equal(host.style.touchAction, 'pan-x pan-y');

    mode.isDrawing = true;
    input.update();
    input.detach();
    assert.equal(host.style.touchAction, 'pan-x pan-y');
    assert.equal(host.style.userSelect, '');
  });
});
