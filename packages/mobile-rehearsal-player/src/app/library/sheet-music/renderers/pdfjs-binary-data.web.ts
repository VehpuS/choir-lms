import { Asset } from 'expo-asset';

import type { PdfDocumentSourceOptions } from './pdf-web-types';
import {
  findPdfBinaryUrl,
  type PdfBinaryRequest,
  type PdfWasmFilename,
} from './pdfjs-binary-files';

// pdf.js's WebAssembly image decoders ship as Metro assets (`wasm` is in
// `assetExts`): scanned scores often hold JPEG 2000 or JBIG2 images, which
// pdf.js 5+ decodes only through these modules.
const WASM_ASSETS: Record<PdfWasmFilename, number> = {
  'jbig2.wasm': require('pdfjs-dist/wasm/jbig2.wasm'),
  'openjpeg.wasm': require('pdfjs-dist/wasm/openjpeg.wasm'),
};

const getWasmUrls = (): Record<PdfWasmFilename, string> => ({
  'jbig2.wasm': Asset.fromModule(WASM_ASSETS['jbig2.wasm']).uri,
  'openjpeg.wasm': Asset.fromModule(WASM_ASSETS['openjpeg.wasm']).uri,
});

/**
 * Handed to pdf.js as `BinaryDataFactory`. With a custom factory pdf.js turns
 * `useWorkerFetch` off, so its worker asks the page for each file and this
 * answers from the asset map; anything else is refused.
 */
class AssetBinaryDataFactory {
  async fetch(request: PdfBinaryRequest): Promise<Uint8Array> {
    const url = findPdfBinaryUrl(request, getWasmUrls());

    if (url === undefined) {
      throw new Error(
        `pdf.js asked for ${request.filename}, which is not served.`,
      );
    }

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(
        `${request.filename} failed to load (${response.status}).`,
      );
    }

    return new Uint8Array(await response.arrayBuffer());
  }
}

export const getPdfBinaryDataOptions = (): PdfDocumentSourceOptions => ({
  BinaryDataFactory: AssetBinaryDataFactory,
});
