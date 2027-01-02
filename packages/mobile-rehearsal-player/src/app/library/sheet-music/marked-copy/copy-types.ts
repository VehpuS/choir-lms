import type { SheetMusicMark } from '@org/audio-library-models';

import type { MarksMap } from '../marks/placing/marks-map';

/** What placing marks for drawing needs of a map; paper takes no presses. */
export type MarkPlaces = Pick<MarksMap, 'toPixel' | 'unitOf'>;

/** Where a mark is cut off: it goes on in another row. */
export type MarkCut = { left?: number; right?: number };

/** A part of a page that marks are placed in by themselves, such as a row of bars. */
export type CopyRegion = {
  places: MarkPlaces;
  /** Null where the mark has no part in this region. */
  shareOf(mark: SheetMusicMark): MarkCut | null;
};

// The app's TypeScript config carries no DOM library, so the slice of the
// canvas used here is described structurally.
export type CopyPath = object;
export type CopyContext = {
  arc(x: number, y: number, radius: number, from: number, to: number): void;
  beginPath(): void;
  clip(): void;
  direction: 'ltr' | 'rtl';
  drawImage(
    image: unknown,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void;
  fill(path?: CopyPath): void;
  fillRect(x: number, y: number, width: number, height: number): void;
  fillStyle: string;
  fillText(text: string, x: number, y: number): void;
  font: string;
  globalAlpha: number;
  globalCompositeOperation: string;
  lineCap: 'butt' | 'round' | 'square';
  lineJoin: 'round';
  lineWidth: number;
  measureText(text: string): { width: number };
  rect(x: number, y: number, width: number, height: number): void;
  restore(): void;
  save(): void;
  scale(x: number, y: number): void;
  stroke(path?: CopyPath): void;
  strokeStyle: string;
  textAlign: 'center' | 'left' | 'right';
  translate(x: number, y: number): void;
};
export type CopyCanvas = {
  getContext(kind: '2d'): CopyContext | null;
  height: number;
  toBlob(
    done: (blob: Blob | null) => void,
    type: string,
    quality?: number,
  ): void;
  width: number;
};

/** In points, 72 to the inch. */
export type CopyPageSize = { height: number; width: number };

/** The pages of a file, ready to be drawn one at a time. */
export type CopySource = {
  /** The page being read, 0-based. */
  currentPage: number;
  dispose(): void;
  /** Draws a page without its marks, sizing the canvas; false when it can't. */
  drawPage(
    index: number,
    canvas: CopyCanvas,
    widthPx: number,
  ): Promise<boolean>;
  /** How much of a page's height is empty at its end, from 0 to 1. */
  freeBelow(index: number): number;
  pageCount: number;
  pageSize(index: number): CopyPageSize;
  regions(index: number, widthPx: number): readonly CopyRegion[];
};

/** Opens the pages of what the viewer shows now; null when they can't be drawn. */
export type CopyOpener = () => Promise<CopySource | null>;
