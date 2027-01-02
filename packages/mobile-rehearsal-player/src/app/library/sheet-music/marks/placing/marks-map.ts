import type { MarkAnchor, MarkPoint } from '@org/audio-library-models';

export type PixelPoint = { x: number; y: number };

/**
 * Where marks sit in a drawn document, both ways: from a place in the music or
 * on a page to a spot in the scrolled content, in CSS pixels, and back. Each
 * renderer gives one for what it has drawn now; it is out of date as soon as
 * the document is laid out again.
 */
export type MarksMap = {
  /** The scrolled content's size. */
  height: number;
  width: number;
  /** What a mark put at this spot is fixed to; null when nothing is there to hold it. */
  anchorAt(spot: PixelPoint): MarkAnchor | null;
  /** A spot as a point of `anchor`, which may lie outside its staff or page. */
  toPoint(anchor: MarkAnchor, spot: PixelPoint): MarkPoint | null;
  /** Null while the anchor is not shown: its part is hidden, or the file changed. */
  toPixel(anchor: MarkAnchor, point: MarkPoint): PixelPoint | null;
  /** The nearest spot a mark on this anchor may reach: a PDF page ends at its edge. */
  keepWithin(anchor: MarkAnchor, spot: PixelPoint): PixelPoint;
  /** Pixels per unit of a stroke's width or a text's size. */
  unitOf(anchor: MarkAnchor): number;
};
