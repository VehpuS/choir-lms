import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findPdfBinaryUrl, PDF_WASM_FILENAMES } from './pdfjs-binary-files';

const PDFJS_ROOT = path.dirname(require.resolve('pdfjs-dist/package.json'));

const WASM_URLS = {
  'jbig2.wasm': '/assets/jbig2.abc.wasm',
  'openjpeg.wasm': '/assets/openjpeg.def.wasm',
};

describe('findPdfBinaryUrl', () => {
  it('answers the OpenJPEG and JBIG2 decoders from the asset map', () => {
    assert.equal(
      findPdfBinaryUrl(
        { filename: 'openjpeg.wasm', kind: 'wasmUrl' },
        WASM_URLS,
      ),
      '/assets/openjpeg.def.wasm',
    );
    assert.equal(
      findPdfBinaryUrl({ filename: 'jbig2.wasm', kind: 'wasmUrl' }, WASM_URLS),
      '/assets/jbig2.abc.wasm',
    );
  });

  it('refuses wasm files that are not served', () => {
    assert.equal(
      findPdfBinaryUrl(
        { filename: 'qcms_bg.wasm', kind: 'wasmUrl' },
        WASM_URLS,
      ),
      undefined,
    );
    assert.equal(
      findPdfBinaryUrl(
        { filename: 'openjpeg_nowasm_fallback.js', kind: 'wasmUrl' },
        WASM_URLS,
      ),
      undefined,
    );
  });

  it('refuses CMaps and standard fonts', () => {
    assert.equal(
      findPdfBinaryUrl(
        { filename: 'openjpeg.wasm', kind: 'cMapUrl' },
        WASM_URLS,
      ),
      undefined,
    );
    assert.equal(
      findPdfBinaryUrl(
        { filename: 'FoxitSans.pfb', kind: 'standardFontDataUrl' },
        WASM_URLS,
      ),
      undefined,
    );
  });

  it('does not answer inherited object keys', () => {
    assert.equal(
      findPdfBinaryUrl({ filename: 'toString', kind: 'wasmUrl' }, WASM_URLS),
      undefined,
    );
  });
});

describe('the decoders served match the installed pdf.js', () => {
  // `pdfjs-binary-data.web.ts` requires these files, and pdf.js's worker asks
  // for them by these names; a pdf.js bump that renames one fails here.
  const workerSource = readFileSync(
    path.join(PDFJS_ROOT, 'legacy/build/pdf.worker.mjs'),
    'utf8',
  );

  for (const filename of PDF_WASM_FILENAMES) {
    it(`ships and asks for ${filename}`, () => {
      assert.ok(existsSync(path.join(PDFJS_ROOT, 'wasm', filename)));
      assert.ok(workerSource.includes(`"${filename}"`));
    });
  }
});
