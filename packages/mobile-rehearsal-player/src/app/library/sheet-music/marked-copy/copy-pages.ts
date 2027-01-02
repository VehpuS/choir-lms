import type { SheetMusicMark } from '@org/audio-library-models';

import { appTheme } from '../../../utils/theme';
import type { CommentRow } from '../marks/comments/comment-rows-model';
import type {
  CopyCanvas,
  CopyPageSize,
  CopyPath,
  CopySource,
} from './copy-types';
import { paintMarks } from './paint-marks';
import { measureNotes, paintNotes, type CopyNote } from './paint-notes';

/** What the browser gives to draw and encode pages with. */
export type CopyTools = {
  createBlob: (parts: readonly Uint8Array[], type: string) => Blob;
  createCanvas: () => CopyCanvas;
  createPath: (path: string) => CopyPath;
  /** Lets the browser show progress and take a press between pages. */
  rest: () => Promise<void>;
};

/** A document and the marks to draw on it. */
export type CopyContent = {
  /** In the order of the music. */
  comments: readonly CommentRow[];
  /** Numbers the comments and writes them out; without it they are left out. */
  hasComments: boolean;
  marks: readonly SheetMusicMark[];
  source: CopySource;
};

const POINTS_PER_INCH = 72;
const DOTS_PER_INCH = 200;
/** iPhones draw nothing on a canvas much larger than this. */
const MAX_SIDE_PX = 4000;
const MAX_AREA_PX = MAX_SIDE_PX ** 2;
const MIN_NOTE_PAGE_SHAPE = 0.5;
// Words wrap a little differently at another width.
const AREA_MARGIN = 0.97;

export class CopyError extends Error {}

/** How wide a page is drawn: sharp in print, and within what a phone can hold. */
export const copyWidth = ({ height, width }: CopyPageSize): number =>
  Math.round(
    width *
      Math.min(
        DOTS_PER_INCH / POINTS_PER_INCH,
        MAX_SIDE_PX / Math.max(width, height, 1),
      ),
  );

/** Gives the pixels back at once; Safari keeps them until then. */
export const release = (canvas: CopyCanvas): void => {
  canvas.width = 0;
  canvas.height = 0;
};

const contextOf = (canvas: CopyCanvas) => {
  const context = canvas.getContext('2d');

  if (!context) {
    throw new CopyError('No canvas to draw on');
  }

  return context;
};

export type NumberedComments = {
  notes: CopyNote[];
  numbers: ReadonlyMap<string, number>;
};

const numberRows = (comments: readonly CommentRow[]): NumberedComments => ({
  notes: comments.map(({ detail, text }, index) => ({
    number: index + 1,
    place: detail,
    text,
  })),
  numbers: new Map(comments.map(({ id }, index) => [id, index + 1])),
});

/** A comment on a part that is hidden now is not in the copy, as the part isn't. */
const shownComments = ({ comments, hasComments }: CopyContent) =>
  hasComments ? comments.filter(({ hiddenPartKey }) => !hiddenPartKey) : [];

/** The numbers of all comments in the copy, in the order of the list. */
export const numberComments = (content: CopyContent): NumberedComments =>
  numberRows(shownComments(content));

/** Only the comments whose pins are on one page, for a picture of it. */
const numberPageComments = (
  content: CopyContent,
  page: number,
): NumberedComments => {
  const { marks, source } = content;
  const regions = source.regions(page, copyWidth(source.pageSize(page)));
  const isHere = ({ id }: CommentRow) => {
    const mark = marks.find((candidate) => candidate.id === id);

    return (
      mark !== undefined &&
      regions.some((region) => region.shareOf(mark) !== null)
    );
  };

  return numberRows(shownComments(content).filter(isHere));
};

/** A page of the document with its marks, `width` pixels wide. */
export const drawMarkedPage = async (options: {
  content: CopyContent;
  numbers: ReadonlyMap<string, number>;
  page: number;
  tools: CopyTools;
  width: number;
}): Promise<CopyCanvas> => {
  const { content, numbers, page, tools, width } = options;
  const canvas = tools.createCanvas();

  if (!(await content.source.drawPage(page, canvas, width))) {
    throw new CopyError(`Page ${page + 1} could not be drawn`);
  }

  const context = contextOf(canvas);

  content.source.regions(page, width).forEach((region) =>
    paintMarks({
      context,
      createPath: tools.createPath,
      marks: content.marks,
      numbers,
      region,
      size: canvas,
    }),
  );

  return canvas;
};

const blankPage = (tools: CopyTools, width: number, height: number) => {
  const canvas = tools.createCanvas();

  canvas.width = width;
  canvas.height = height;

  const context = contextOf(canvas);

  context.fillStyle = appTheme.colors.paper;
  context.fillRect(0, 0, width, height);

  return canvas;
};

const notesHeight = (canvas: CopyCanvas, notes: readonly CopyNote[]) =>
  measureNotes(contextOf(canvas), notes, canvas.width) * canvas.width;

/** Writes the comments under the music where the page has room for them all. */
export const writeNotesUnder = (options: {
  canvas: CopyCanvas;
  /** How much of the page's height is empty at its end, from 0 to 1. */
  free: number;
  notes: readonly CopyNote[];
}): boolean => {
  const { canvas, free, notes } = options;
  const room = canvas.height * free;

  if (notes.length === 0 || notesHeight(canvas, notes) > room) {
    return false;
  }

  paintNotes({
    context: contextOf(canvas),
    notes,
    size: canvas,
    top: canvas.height - room,
  });

  return true;
};

/** As large as the document's pages, though never too low for a few lines. */
export const notePageSize = ({
  height,
  width,
}: CopyPageSize): CopyPageSize => ({
  height: Math.max(height, width * MIN_NOTE_PAGE_SHAPE),
  width,
});

/** A page that lists comments, and the ones that did not fit on it. */
export const drawNotePage = (options: {
  notes: readonly CopyNote[];
  size: CopyPageSize;
  tools: CopyTools;
  width: number;
}): { canvas: CopyCanvas; rest: CopyNote[] } => {
  const { notes, size, tools, width } = options;
  const canvas = blankPage(
    tools,
    width,
    Math.round((width * size.height) / size.width),
  );
  const rest = paintNotes({
    context: contextOf(canvas),
    notes,
    size: canvas,
    top: 0,
  });

  return { canvas, rest };
};

/** One page with its marks and, under it, the comments on it. */
export const drawPicture = async (options: {
  content: CopyContent;
  page: number;
  tools: CopyTools;
  width: number;
}): Promise<CopyCanvas> => {
  const { content, page, tools, width } = options;
  const { notes, numbers } = numberPageComments(content, page);
  const canvas = await drawMarkedPage({
    content,
    numbers,
    page,
    tools,
    width,
  });
  const free = content.source.freeBelow(page);

  if (notes.length === 0 || writeNotesUnder({ canvas, free, notes })) {
    return canvas;
  }

  const top = canvas.height;
  const height = Math.ceil(top + notesHeight(canvas, notes));
  const area = height * width;

  if (area > MAX_AREA_PX) {
    release(canvas);

    // Everything on the page grows with its width, so a narrower one fits.
    return drawPicture({
      ...options,
      width: Math.floor(width * Math.sqrt(MAX_AREA_PX / area) * AREA_MARGIN),
    });
  }

  const longer = blankPage(tools, width, height);
  const context = contextOf(longer);

  context.drawImage(canvas, 0, 0, width, top);
  paintNotes({ context, notes, size: longer, top });
  release(canvas);

  return longer;
};
