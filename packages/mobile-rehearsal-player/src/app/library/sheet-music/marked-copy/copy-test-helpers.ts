import type { CopyTools } from './copy-pages';
import type { CopyCanvas, CopyContext, CopySource } from './copy-types';

// Letters about half as wide as they are high.
const LETTER_WIDTH = 0.5;
const FONT_SIZE = /([\d.]+)px/;

/** What was drawn, in order: the call, and the state that matters for it. */
export type DrawnCall = {
  call: string;
  clip?: readonly number[];
  color?: string;
  direction?: string;
  text?: string;
  values: readonly unknown[];
};

/** A canvas that keeps what is drawn on it instead of drawing it. */
export const createFakeCanvas = (calls: DrawnCall[] = []) => {
  let box: readonly number[] | undefined;
  let clip: readonly number[] | undefined;
  const saved: (readonly number[] | undefined)[] = [];
  const log = (call: string, values: readonly unknown[]) =>
    calls.push({
      call,
      ...(clip ? { clip } : {}),
      color: call.startsWith('fill') ? context.fillStyle : context.strokeStyle,
      direction: context.direction,
      values,
    });
  const context: CopyContext = {
    arc: (...values) => log('arc', values),
    beginPath: () => undefined,
    clip: () => {
      clip = box;
    },
    direction: 'ltr',
    drawImage: (...values) => log('drawImage', values.slice(1)),
    fill: (path) => log('fill', [path]),
    fillRect: (...values) => log('fillRect', values),
    fillStyle: '',
    fillText: (...values) => log('fillText', values),
    font: '',
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    lineCap: 'butt',
    lineJoin: 'round',
    lineWidth: 1,
    measureText: (text) => ({
      width:
        text.length *
        LETTER_WIDTH *
        Number(FONT_SIZE.exec(context.font)?.[1] ?? 0),
    }),
    rect: (...values) => {
      box = values;
    },
    restore: () => {
      clip = saved.pop();
    },
    save: () => {
      saved.push(clip);
    },
    scale: () => undefined,
    stroke: (path) => log('stroke', [path, context.lineWidth]),
    strokeStyle: '',
    textAlign: 'left',
    translate: (...values) => log('translate', values),
  };
  const canvas: CopyCanvas = {
    getContext: () => context,
    height: 0,
    toBlob: (done, type) =>
      done(
        new Blob([`${canvas.width}x${canvas.height}`], {
          type,
        } as BlobOptions),
      ),
    width: 0,
  };

  return { calls, canvas, context };
};

/** Tools that remember each canvas they gave. */
export const createFakeTools = () => {
  const canvases: ReturnType<typeof createFakeCanvas>[] = [];
  const tools: CopyTools = {
    createBlob: (parts, type) =>
      new Blob(parts as unknown as Blob[], { type } as BlobOptions),
    createCanvas: () => {
      const fake = createFakeCanvas();

      canvases.push(fake);

      return fake.canvas;
    },
    createPath: (path) => ({ path }),
    rest: async () => undefined,
  };

  return { canvases, tools };
};

/** Pages twice as high as wide; marks on a page's anchor belong to it. */
export const createFakeSource = (
  overrides: Partial<CopySource> = {},
): CopySource => ({
  currentPage: 0,
  dispose: () => undefined,
  drawPage: async (_index, canvas, width) => {
    canvas.width = width;
    canvas.height = width * 2;

    return true;
  },
  freeBelow: () => 0,
  pageCount: 2,
  pageSize: () => ({ height: 800, width: 400 }),
  regions: (index, width) => [
    {
      places: {
        toPixel: (_anchor, [x, y]) => ({ x: x * width, y: y * width }),
        unitOf: () => width / 400,
      },
      shareOf: ({ anchor }) =>
        anchor.kind === 'page' && anchor.page === index ? {} : null,
    },
  ],
  ...overrides,
});
