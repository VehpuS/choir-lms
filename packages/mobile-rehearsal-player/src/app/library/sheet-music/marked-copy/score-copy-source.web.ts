import type {
  ResolvedPartSelection,
  ScorePart,
} from '@org/audio-library-models';

import { appTheme } from '../../../utils/theme';
import { resolveVisibilityFlags } from '../renderers/part-visibility';
import { createBlob } from './copy-tools.web';
import type { CopyCanvas, CopySource } from './copy-types';
import {
  createSystemPlaces,
  pageOfBar,
  readPaperPages,
  shareOfSystem,
  type PaperLayout,
} from './score-pages';

// The app's TypeScript config carries no DOM library, so the slices of the DOM
// and of OpenSheetMusicDisplay used here are described structurally.
type Stage = {
  querySelectorAll(selector: string): ArrayLike<object>;
  remove(): void;
  style: { cssText: string };
};
type StageDocument = {
  body: { appendChild(node: Stage): unknown };
  createElement(tag: 'div'): Stage;
};
type Picture = { decode(): Promise<void>; src: string };
type BrowserScope = {
  Image: new () => Picture;
  URL: {
    createObjectURL(blob: Blob): string;
    revokeObjectURL(url: string): void;
  };
  XMLSerializer: new () => { serializeToString(node: object): string };
  document: StageDocument;
};
type PaperOsmd = {
  GraphicSheet: PaperLayout;
  Sheet: { Instruments: { Staves: readonly unknown[]; Visible: boolean }[] };
  load(musicXml: string): Promise<unknown>;
  render(): void;
  zoom: number;
};
type PaperOsmdModule = {
  OpenSheetMusicDisplay: new (
    stage: Stage,
    options: Record<string, unknown>,
  ) => PaperOsmd;
};

/**
 * How wide an A4 page is laid out. Staves are 40 px high at zoom 1, so this
 * makes them 5.6 mm in print, as in a choir edition.
 */
const PAPER_WIDTH_PX = 1500;
const A4 = { height: 841.89, width: 595.28 };
const PAPER_HEIGHT_PX = (PAPER_WIDTH_PX * A4.height) / A4.width;
// Lyrics and marks reach this far under the last staff.
const UNDER_STAFF_PX = 110;
const PAGE_SVG_SELECTOR = 'svg[id^="osmdSvgPage"]';
const ROOT_TAG = /<svg\b[^>]*>/;
const WIDTH = /\bwidth="[^"]*"/;
const HEIGHT = /\bheight="[^"]*"/;
const SVG_TYPE = 'image/svg+xml';
const STAGE_STYLE = `position:absolute;left:-100000px;top:0;width:${PAPER_WIDTH_PX}px;visibility:hidden;`;

const scope = () => globalThis as unknown as BrowserScope;

/** Safari draws a picture at its own size first, so the page is given the size it is for. */
const toSizedSvg = (markup: string, widthPx: number): string =>
  markup.replace(ROOT_TAG, (tag) =>
    tag
      .replace(WIDTH, `width="${widthPx}"`)
      .replace(HEIGHT, `height="${(widthPx * A4.height) / A4.width}"`),
  );

/** Draws one page of the score, which is a drawing of its own, into a canvas. */
const drawSvgPage = async (
  svg: object,
  canvas: CopyCanvas,
  widthPx: number,
): Promise<boolean> => {
  const { Image, URL: urls, XMLSerializer } = scope();
  const address = urls.createObjectURL(
    createBlob(
      [toSizedSvg(new XMLSerializer().serializeToString(svg), widthPx)],
      SVG_TYPE,
    ),
  );

  try {
    const picture = new Image();

    picture.src = address;
    await picture.decode();
    canvas.width = widthPx;
    canvas.height = Math.round((widthPx * A4.height) / A4.width);

    const context = canvas.getContext('2d');

    if (!context) {
      return false;
    }

    context.fillStyle = appTheme.colors.paper;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);

    return true;
  } catch {
    return false;
  } finally {
    urls.revokeObjectURL(address);
  }
};

/**
 * Lays a score out again for paper: rows of bars on A4 pages, off screen, with
 * the parts that show now. On screen it is one row that scrolls sideways.
 */
export const openScoreCopySource = async (options: {
  /** The bar being read, from 1. */
  currentBar: number;
  musicXml: string;
  parts: readonly ScorePart[];
  resolved: ResolvedPartSelection;
}): Promise<CopySource | null> => {
  const { currentBar, musicXml, parts, resolved } = options;
  const { document } = scope();
  const stage = document.createElement('div');

  stage.style.cssText = STAGE_STYLE;
  document.body.appendChild(stage);

  try {
    const { OpenSheetMusicDisplay } =
      (await import('opensheetmusicdisplay')) as unknown as PaperOsmdModule;
    const osmd = new OpenSheetMusicDisplay(stage, {
      autoResize: false,
      backend: 'svg',
      drawTitle: true,
      pageFormat: 'A4_P',
    });

    await osmd.load(musicXml);

    const { Instruments } = osmd.Sheet;

    if (Instruments.length === parts.length) {
      const flags = resolveVisibilityFlags(parts, resolved);

      Instruments.forEach((instrument, index) => {
        instrument.Visible = flags[index] ?? true;
      });
    }

    osmd.zoom = 1;
    osmd.render();

    const shown = Instruments.filter(({ Visible }) => Visible);
    const pages = readPaperPages(
      osmd.GraphicSheet,
      resolved.visible.map(({ id }, index) => ({
        id,
        staffCount: shown[index]?.Staves.length ?? 0,
      })),
    );
    const barCount = osmd.GraphicSheet.MeasureList.length;
    const svgs = Array.from(stage.querySelectorAll(PAGE_SVG_SELECTOR));

    if (pages.length === 0 || svgs.length !== pages.length) {
      throw new Error('The score has no pages');
    }

    return {
      currentPage: pageOfBar(pages, currentBar),
      dispose: () => stage.remove(),
      drawPage: async (index, canvas, widthPx) => {
        const svg = svgs[index];

        return svg ? drawSvgPage(svg, canvas, widthPx) : false;
      },
      freeBelow: (index) => {
        const staves = pages[index]?.systems.at(-1)?.staves ?? [];
        const end = Math.max(
          0,
          ...staves.map(({ height, top }) => top + height + UNDER_STAFF_PX),
        );

        return Math.max(0, 1 - end / PAPER_HEIGHT_PX);
      },
      pageCount: pages.length,
      pageSize: () => A4,
      regions: (index, widthPx) => {
        const scale = widthPx / PAPER_WIDTH_PX;

        return (pages[index]?.systems ?? []).map((system) => ({
          places: createSystemPlaces(system, scale),
          shareOf: (mark) => shareOfSystem(mark, system, barCount, scale),
        }));
      },
    };
  } catch (error) {
    console.error('Could not lay the score out for paper', error);
    stage.remove();

    return null;
  }
};
