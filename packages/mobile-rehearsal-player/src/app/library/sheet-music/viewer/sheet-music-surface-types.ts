import type {
  PdfLayout,
  ResolvedPartSelection,
  ScoreNoteRange,
  ScoreBars,
  ScorePart,
  PartSelectionRequest,
} from '@org/audio-library-models';

import type {
  PdfPageRequest,
  PdfPageState,
} from '../pdf-layout/pdf-page-controls-model';
import type { CopyOpener } from '../marked-copy/copy-types';
import type { GoToJump } from './go-to/use-go-to';
import type { MarksSurface } from '../marks/drawing/marks-surface-types';
import type { PdfRendering } from '../renderers/sheet-music-renderer';
import type { ViewerFailureReason } from './model';
import type { LoadedSheetMusic } from './use-sheet-music-document';

/** The parts of a drawn score and which of them are shown. */
export type ScoreInfo = {
  bars: ScoreBars;
  /** The range of the parts shown, for centring the piano; null if none. */
  noteRange: ScoreNoteRange | null;
  parts: readonly ScorePart[];
  resolved: ResolvedPartSelection;
};

export type SheetMusicSurfaceProps = {
  document: LoadedSheetMusic;
  /**
   * The PDF page (0-based) to open on. The viewer draws the surface again when
   * the window changes shape (a rotated phone), and this keeps the reader's place.
   */
  initialPage?: number;
  /**
   * Each change asks the page area to take keyboard focus back (a sheet
   * closed or a toolbar button was used), unless a text field has it.
   */
  focusRequest?: number;
  /** The marks drawn over the document, and what annotating does; none until they were read. */
  marks?: MarksSurface;
  /** The latest request to scroll to a bar; each new one scrolls again. */
  jump: GoToJump | undefined;
  /** The document is drawn and its pages can be copied (`undefined` when it closes). */
  onCopyOpener?: (opener: CopyOpener | undefined) => void;
  onFailed: (reason: ViewerFailureReason) => void;
  /** The zoom that fits a score's height to the space; not called for a PDF. */
  onFitZoom: (zoom: number) => void;
  /** `null` for a PDF, which has no parts. Called again when the selection changes. */
  onRendered: (info: ScoreInfo | null) => void;
  /**
   * A PDF was zoomed by pinch, wheel, or double tap; the viewer takes the zoom
   * so its readout and buttons follow. Not called for a score.
   */
  onZoomChange: (zoom: number) => void;
  /**
   * A PDF is open and can draw page thumbnails (`undefined` when it closes).
   * Not called for a score.
   */
  onThumbnailDrawer?: (draw: PdfRendering['drawThumbnail'] | undefined) => void;
  /** The page area's width in pixels, when a PDF is drawn and when it changes. Not called for a score. */
  onViewerWidth?: (width: number) => void;
  /** A PDF's current page, when it opens and each time it changes. Not called for a score. */
  onPageChange?: (state: PdfPageState) => void;
  /** The latest request to turn a PDF to a page; each new one moves again. */
  pageRequest?: PdfPageRequest;
  /** How a PDF's pages are laid out; defaults to `scroll`. Not used for a score. */
  pdfLayout?: PdfLayout;
  /**
   * Semitones the playing item's pitch is shifted; the sung note marks the
   * written note this far below it. Zero when unshifted or nothing plays. Not
   * used for a PDF.
   */
  pitchOffset?: number;
  selection: PartSelectionRequest | undefined;
  zoom: number;
};
