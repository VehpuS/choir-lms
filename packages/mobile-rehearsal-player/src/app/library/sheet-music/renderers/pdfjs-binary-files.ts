// pdf.js asks for its WebAssembly image decoders by file name. Metro serves
// assets under hashed names, so the web build answers those requests from a
// name-to-URL map instead of a `wasmUrl` prefix.

/** What pdf.js's worker sends when it needs a binary file (`FetchBinaryData`). */
export type PdfBinaryRequest = { filename: string; kind: string };

/** The decoders served: OpenJPEG (JPEG 2000) and JBIG2, as in scanned scores. */
export const PDF_WASM_FILENAMES = ['openjpeg.wasm', 'jbig2.wasm'] as const;

export type PdfWasmFilename = (typeof PDF_WASM_FILENAMES)[number];

/**
 * The URL that answers a request, or `undefined` for anything not served:
 * CMaps, standard fonts, the colour-profile module and the JavaScript fallbacks
 * stay unavailable, as they were on pdf.js 3.11.
 */
export const findPdfBinaryUrl = (
  request: PdfBinaryRequest,
  wasmUrls: Readonly<Record<PdfWasmFilename, string>>,
): string | undefined => {
  if (request.kind !== 'wasmUrl') {
    return undefined;
  }

  return (PDF_WASM_FILENAMES as readonly string[]).includes(request.filename)
    ? wasmUrls[request.filename as PdfWasmFilename]
    : undefined;
};
