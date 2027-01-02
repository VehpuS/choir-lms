import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { openPdf } from '../renderers/pdfjs-loader';
import { writePicturePdf, type PicturePage } from './pdf-writer';

const A4 = { heightPt: 841.89, widthPt: 595.28 };
const page = (bytes: number[]): PicturePage => ({
  ...A4,
  jpeg: new Uint8Array(bytes),
  pixelHeight: 2339,
  pixelWidth: 1654,
});
const join = (pieces: readonly Uint8Array[]) =>
  new Uint8Array(Buffer.concat(pieces));

describe('writePicturePdf', () => {
  it('writes a file that pdf.js opens, page by page at its size', async () => {
    const { doc, pages } = await openPdf(
      join(
        writePicturePdf([
          page([1, 2, 3]),
          { ...page([4]), heightPt: 300, widthPt: 500 },
        ]),
      ),
    );

    await doc.destroy();

    assert.deepEqual(
      pages.map(({ height, width }) => [width, height]),
      [
        [595.28, 841.89],
        [500, 300],
      ],
    );
  });

  it('points its table at every object and keeps the pictures whole', () => {
    const picture = [0xff, 0xd8, 0x80, 0x00, 0xff, 0xd9];
    const text = Buffer.from(
      join(writePicturePdf([page(picture), page(picture)])),
    ).toString('latin1');
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n $/gm)].map(
      ([, offset]) => Number(offset),
    );

    assert.equal(offsets.length, 8);
    offsets.forEach((offset, index) =>
      assert.ok(text.startsWith(`${index + 1} 0 obj\n`, offset)),
    );
    assert.equal(
      text.split(`stream\n${String.fromCharCode(...picture)}\nendstream`)
        .length,
      3,
    );
    assert.ok(
      text.startsWith('xref\n', Number(/startxref\n(\d+)/.exec(text)?.[1])),
    );
  });
});
