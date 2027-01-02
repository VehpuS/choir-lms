import type { PdfRendering } from '../renderers/sheet-music-renderer';
import { createPageMarksMap } from '../marks/placing/page-marks-map';
import type { CopySource } from './copy-types';

/** The pages of the open PDF, at their own size whatever the layout on screen. */
export const createPdfCopySource = (
  pdf: Pick<
    PdfRendering,
    'currentPage' | 'drawPage' | 'pageCount' | 'pageSize'
  >,
): CopySource => ({
  currentPage: pdf.currentPage(),
  // The document belongs to the viewer.
  dispose: () => undefined,
  drawPage: (index, canvas, widthPx) =>
    pdf.drawPage(index, canvas, widthPx).done,
  freeBelow: () => 0,
  pageCount: pdf.pageCount,
  pageSize: pdf.pageSize,
  regions: (index, width) => {
    const size = pdf.pageSize(index);
    const height = (width * size.height) / size.width;
    // Only this page has a place, so marks on the others are not drawn.
    const box = { height, left: 0, top: 0, width };
    const page = createPageMarksMap({ boxes: [box], height, width });
    const onlyPage = { kind: 'page', page: 0 } as const;

    return [
      {
        places: {
          toPixel: (_anchor, point) => page.toPixel(onlyPage, point),
          unitOf: () => page.unitOf(onlyPage),
        },
        shareOf: ({ anchor }) =>
          anchor.kind === 'page' && anchor.page === index ? {} : null,
      },
    ];
  },
});
