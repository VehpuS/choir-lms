import type { MarksMap } from '../marks/placing/marks-map';
import type { PdfPageRange } from './pdf-layout-model';
import type {
  PdfLayout,
  ResolvedPartSelection,
  ScoreNoteRange,
  ScoreBars,
  ScorePart,
  PartSelectionRequest,
} from '@org/audio-library-models';

export type ScoreRenderFailureReason =
  /** The text could not be read as a score (or has no parts to draw). */
  | 'invalid-score'
  /** No renderer exists for this platform yet (native, see native-playback-follow-ups 1.6). */
  | 'unsupported-platform';

/** What the marks drawn over a document need from its renderer. */
type MarksHost = {
  /**
   * Where marks sit in what is drawn now, in pixels of the scrolled content.
   * Ask again after each `onLayoutChange`.
   */
  marksMap(): MarksMap;
  /** Called after each new layout (a zoom, other parts, a run measured); returns the way to stop. */
  onLayoutChange(listener: () => void): () => void;
};

/** A score on screen: it can be re-filtered, zoomed, and torn down. */
export type ScoreRendering = MarksHost & {
  /** The bars of the score: how many, the number printed on each, its rehearsal marks. */
  readonly bars: ScoreBars;
  /** Every part the score declares, whether or not it is shown. */
  readonly parts: readonly ScorePart[];
  /** Which parts are shown now, and why a fallback happened. */
  readonly resolved: ResolvedPartSelection;
  /**
   * The lowest and highest sounding note of the parts shown now, or null when
   * they have no pitched notes. The viewer centres the piano on it.
   */
  noteRange(): ScoreNoteRange | null;
  /** Removes the drawing and releases the renderer. */
  dispose(): void;
  /** Redraws with a different part selection and returns what is now shown. */
  applySelection(
    selection: PartSelectionRequest | undefined,
  ): ResolvedPartSelection;
  /**
   * The drawn height at zoom 1, in the same units as the container's height,
   * or 0 when it cannot be measured. The viewer fits the zoom to the height
   * it has (design Decision 11).
   */
  naturalHeight(): number;
  /**
   * The name of the part whose staff is at `y`, in pixels from the top of the
   * drawing at the current zoom, or undefined for blank space or when the staves
   * cannot be matched to parts.
   */
  partNameAtY(y: number): string | undefined;
  /**
   * Scrolls so that bar `barIndex` (1-based, counting every bar) is at the
   * left of the view. A long score draws the run holding the bar first.
   */
  scrollToBar(barIndex: number): void;
  /** 1 is the natural size. */
  setZoom(zoom: number): void;
};

export type ScoreRenderResult =
  | { rendering: ScoreRendering; status: 'rendered' }
  | { reason: ScoreRenderFailureReason; status: 'failed' };

/**
 * Draws a MusicXML score into a host element. The container type is the
 * platform's own (a DOM element on the web), so the viewer, the part filter,
 * and the state model are shared while each platform supplies a renderer.
 * Never throws: a bad score is a typed failure.
 */
export type MusicXmlRenderer<Container> = {
  render(options: {
    container: Container;
    musicXml: string;
    selection: PartSelectionRequest | undefined;
    zoom?: number;
  }): Promise<ScoreRenderResult>;
};

export type PdfRenderFailureReason =
  | 'invalid-pdf'
  /** Needs a password the app cannot ask for; the viewer offers to open it outside. */
  | 'password-protected'
  | 'unsupported-platform';

/** A thumbnail being drawn; `done` settles true once drawn, false if cancelled or failed. */
export type PdfThumbnailTask = {
  cancel(): void;
  done: Promise<boolean>;
};

/** A PDF on screen as a column of pages. */
export type PdfRendering = MarksHost & {
  readonly pageCount: number;
  /** The layout the pages are in now. */
  currentLayout(): PdfLayout;
  /** The page being read (0-based): the one under the middle of the viewport. */
  currentPage(): number;
  /**
   * The pages in view (0-based, first to last): several in `strip` when they
   * are side by side, otherwise the page being read.
   */
  currentPageRange(): PdfPageRange;
  /** The zoom the pages are laid out at now (1 fits the layout: width, whole page, or height). */
  currentZoom(): number;
  /** Removes the pages and releases the document. */
  dispose(): void;
  /**
   * Draws a page (0-based) into `canvas` exactly `widthPx` pixels wide, for a
   * copy rather than the screen. Web only.
   */
  drawPage(index: number, canvas: unknown, widthPx: number): PdfThumbnailTask;
  /**
   * Draws a page (0-based) into `canvas` (a canvas element) at `cssWidth` CSS
   * pixels wide, sizing the canvas to the page. Web only.
   */
  drawThumbnail(
    index: number,
    canvas: unknown,
    cssWidth: number,
  ): PdfThumbnailTask;
  /**
   * Scrolls to a page's start (0-based) in any layout and at any zoom. With
   * `animate` the move is a short smooth scroll, instant under reduced motion.
   */
  goToPage(index: number, options?: { animate?: boolean }): void;
  /** A page's own size in points, 72 to the inch. */
  pageSize(index: number): { height: number; width: number };
  /** The page a smooth turn is heading to, or undefined when none is running. */
  pendingPage(): number | undefined;
  /**
   * Changes the layout, keeping the page at the viewport's start edge in view.
   * The zoom returns to 1 (the new layout's fit); read `currentZoom` afterwards.
   */
  setLayout(layout: PdfLayout): void;
  /**
   * Sets the zoom (1 fits the layout's width, whole page, or height) and lays the pages out again.
   * Call it with the current zoom after the container's width changes.
   */
  setZoom(zoom: number): void;
  /**
   * Sets the zoom keeping the page point under `focal` (a spot in the viewport,
   * measured from its top left) under it, for a pinch, wheel zoom, or double tap.
   */
  setZoomAround(zoom: number, focal: { x: number; y: number }): void;
};

export type PdfRenderResult =
  | { rendering: PdfRendering; status: 'rendered' }
  | { reason: PdfRenderFailureReason; status: 'failed' };

/** Draws a PDF into a host element as a scrolling column of pages. Never throws. */
export type PdfRenderer<Container> = {
  render(options: {
    bytes: Uint8Array;
    container: Container;
    /** Defaults to `scroll`. */
    layout?: PdfLayout;
    /** Called with the page (0-based) when it changes, at most once a frame. */
    onPageChange?: (range: PdfPageRange) => void;
    zoom?: number;
  }): Promise<PdfRenderResult>;
};
