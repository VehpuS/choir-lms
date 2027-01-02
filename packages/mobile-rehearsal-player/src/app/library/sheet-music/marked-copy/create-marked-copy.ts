import { range } from 'es-toolkit';

import {
  CopyError,
  copyWidth,
  drawMarkedPage,
  drawNotePage,
  drawPicture,
  numberComments,
  notePageSize,
  release,
  writeNotesUnder,
  type CopyContent,
  type CopyTools,
} from './copy-pages';
import type { CopyCanvas, CopyPageSize } from './copy-types';
import { writePicturePdf, type PicturePage } from './pdf-writer';

export type CopyFormat = 'pdf' | 'png';

type CopyRequest = {
  content: CopyContent;
  format: CopyFormat;
  onProgress?: (done: number, total: number) => void;
  signal?: { readonly aborted: boolean };
  tools: CopyTools;
};

export type CopyResult =
  | { blob: Blob; status: 'made' }
  | { status: 'cancelled' | 'failed' };

const JPEG_TYPE = 'image/jpeg';
const PNG_TYPE = 'image/png';
const PDF_TYPE = 'application/pdf';
const JPEG_QUALITY = 0.92;

const encode = (
  canvas: CopyCanvas,
  type: string,
  quality?: number,
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new CopyError('The page is empty')),
      type,
      quality,
    );
  });

const toPicturePage = async (
  canvas: CopyCanvas,
  size: CopyPageSize,
): Promise<PicturePage> => {
  const blob = await encode(canvas, JPEG_TYPE, JPEG_QUALITY);
  const page = {
    heightPt: size.height,
    jpeg: new Uint8Array(await blob.arrayBuffer()),
    pixelHeight: canvas.height,
    pixelWidth: canvas.width,
    widthPt: size.width,
  };

  release(canvas);

  return page;
};

/** All pages and then the comments; null once cancelled. Holds one canvas at a time. */
const makePdf = async (request: CopyRequest): Promise<Blob | null> => {
  const { content, onProgress, signal, tools } = request;
  const { source } = content;
  const { notes, numbers } = numberComments(content);
  const pages: PicturePage[] = [];
  const lastPage = source.pageCount - 1;
  let notesLeft = notes;

  for (const page of range(source.pageCount)) {
    onProgress?.(page, source.pageCount);
    await tools.rest();

    if (signal?.aborted) {
      return null;
    }

    const size = source.pageSize(page);
    const canvas = await drawMarkedPage({
      content,
      numbers,
      page,
      tools,
      width: copyWidth(size),
    });

    if (
      page === lastPage &&
      writeNotesUnder({ canvas, free: source.freeBelow(page), notes })
    ) {
      notesLeft = [];
    }

    pages.push(await toPicturePage(canvas, size));
  }

  const lastSize = notePageSize(source.pageSize(lastPage));

  while (notesLeft.length > 0) {
    const { canvas, rest } = drawNotePage({
      notes: notesLeft,
      size: lastSize,
      tools,
      width: copyWidth(lastSize),
    });

    notesLeft = rest;
    pages.push(await toPicturePage(canvas, lastSize));
  }

  return signal?.aborted
    ? null
    : tools.createBlob(writePicturePdf(pages), PDF_TYPE);
};

const makePicture = async ({
  content,
  signal,
  tools,
}: CopyRequest): Promise<Blob | null> => {
  const page = content.source.currentPage;
  const canvas = await drawPicture({
    content,
    page,
    tools,
    width: copyWidth(content.source.pageSize(page)),
  });
  const blob = await encode(canvas, PNG_TYPE);

  release(canvas);

  return signal?.aborted ? null : blob;
};

/** Makes a copy with the marks drawn on it. Never throws: what goes wrong is a result. */
export const createMarkedCopy = async (
  request: CopyRequest,
): Promise<CopyResult> => {
  try {
    const blob = await (request.format === 'pdf'
      ? makePdf(request)
      : makePicture(request));

    return blob ? { blob, status: 'made' } : { status: 'cancelled' };
  } catch (error) {
    console.error('Could not make a copy with marks', error);

    return { status: 'failed' };
  }
};

/**
 * What the copy will look like, `width` pixels wide: the page being read and,
 * in a PDF, the first page of comments where they get one of their own.
 */
export const drawCopyPreview = async (options: {
  content: CopyContent;
  format: CopyFormat;
  tools: CopyTools;
  width: number;
}): Promise<CopyCanvas[]> => {
  const { content, format, tools, width } = options;
  const { source } = content;
  const page = source.currentPage;

  if (format === 'png') {
    return [await drawPicture({ content, page, tools, width })];
  }

  const { notes, numbers } = numberComments(content);
  const canvas = await drawMarkedPage({ content, numbers, page, tools, width });
  const isLast = page === source.pageCount - 1;
  const areUnder =
    isLast && writeNotesUnder({ canvas, free: source.freeBelow(page), notes });

  return notes.length === 0 || areUnder
    ? [canvas]
    : [
        canvas,
        drawNotePage({
          notes,
          size: notePageSize(source.pageSize(page)),
          tools,
          width,
        }).canvas,
      ];
};
