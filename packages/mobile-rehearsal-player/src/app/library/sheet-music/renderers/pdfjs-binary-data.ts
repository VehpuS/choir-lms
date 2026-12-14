import type { PdfDocumentSourceOptions } from './pdf-web-types';

// Outside the web build (Node, where the loader spec runs) pdf.js keeps its own
// defaults; see `pdfjs-binary-data.web.ts` for the browser.
export const getPdfBinaryDataOptions = (): PdfDocumentSourceOptions => ({});
