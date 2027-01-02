/** One page of a picture PDF: a JPEG that fills it. */
export type PicturePage = {
  /** In points, 72 to the inch. */
  heightPt: number;
  jpeg: Uint8Array;
  pixelHeight: number;
  pixelWidth: number;
  widthPt: number;
};

const CATALOG_ID = 1;
const PAGE_TREE_ID = 2;
const FIRST_PAGE_ID = 3;
/** The page itself, its one drawing instruction, and its picture. */
const OBJECTS_PER_PAGE = 3;
const OFFSET_DIGITS = 10;
const POINT_DECIMALS = 100;
// Four bytes over 127 tell programs that pass the file on that it is binary.
const HEADER = '%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n';

const toBytes = (text: string): Uint8Array =>
  Uint8Array.from(text, (character) => character.charCodeAt(0));

const points = (value: number) =>
  Math.round(value * POINT_DECIMALS) / POINT_DECIMALS;

/** The objects of one page, numbered from `id`. */
const pageObjects = (
  { heightPt, jpeg, pixelHeight, pixelWidth, widthPt }: PicturePage,
  id: number,
): (string | Uint8Array)[][] => {
  const contentsId = id + 1;
  const pictureId = id + 2;
  const size = `${points(widthPt)} ${points(heightPt)}`;
  // The picture is one unit square, stretched over the page.
  const draw = `q ${points(widthPt)} 0 0 ${points(heightPt)} 0 0 cm /Page Do Q`;

  return [
    [
      `<< /Type /Page /Parent ${PAGE_TREE_ID} 0 R /MediaBox [0 0 ${size}] /Resources << /XObject << /Page ${pictureId} 0 R >> >> /Contents ${contentsId} 0 R >>`,
    ],
    [`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`],
    [
      `<< /Type /XObject /Subtype /Image /Width ${pixelWidth} /Height ${pixelHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      '\nendstream',
    ],
  ];
};

/**
 * Writes a PDF whose pages are pictures, in the pieces a `Blob` takes, so the
 * pictures are not copied. It knows nothing of text or fonts: whatever a page
 * shows was drawn before, in any script.
 */
export const writePicturePdf = (
  pages: readonly PicturePage[],
): Uint8Array[] => {
  const pageIds = pages.map(
    (_, index) => FIRST_PAGE_ID + index * OBJECTS_PER_PAGE,
  );
  const objects: (string | Uint8Array)[][] = [
    [`<< /Type /Catalog /Pages ${PAGE_TREE_ID} 0 R >>`],
    [
      `<< /Type /Pages /Count ${pages.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`,
    ],
    ...pages.flatMap((page, index) =>
      pageObjects(page, pageIds[index] ?? FIRST_PAGE_ID),
    ),
  ];
  const pieces: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const add = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? toBytes(part) : part;

    pieces.push(bytes);
    length += bytes.length;
  };

  add(HEADER);
  objects.forEach((parts, index) => {
    offsets.push(length);
    add(`${CATALOG_ID + index} 0 obj\n`);
    parts.forEach(add);
    add('\nendobj\n');
  });

  const tableStart = length;
  const rows = offsets.map(
    (offset) => `${String(offset).padStart(OFFSET_DIGITS, '0')} 00000 n \n`,
  );

  add(
    `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${rows.join('')}trailer\n<< /Size ${objects.length + 1} /Root ${CATALOG_ID} 0 R >>\nstartxref\n${tableStart}\n%%EOF\n`,
  );

  return pieces;
};
