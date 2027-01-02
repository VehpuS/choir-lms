import { appTheme } from '../../../utils/theme';
import { MARK_FONT_FAMILY } from '../marks/drawing/marks-svg';
import type { CopyContext } from './copy-types';

/** A comment as the list on paper has it. */
export type CopyNote = {
  number: number;
  /** Such as `Bar 12 · Alto`. */
  place: string;
  text: string;
};

// In widths of the page, so a page of any size reads the same.
const MARGIN = 0.07;
const TEXT_SIZE = 0.0185;
const LINE_HEIGHT = 0.026;
const NOTE_GAP = 0.016;
const TITLE_SIZE = 0.03;
const TITLE_HEIGHT = 0.06;
const TEXT_WEIGHT = 400;
const PLACE_WEIGHT = 600;
// Hebrew and Arabic, by the first letter that has a direction.
const FIRST_LETTER = /\p{L}/u;
const RIGHT_TO_LEFT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff]/;
const NOTES_TITLE = 'Comments';

type NoteLine = { isPlace: boolean; isRightToLeft: boolean; text: string };
/** A note's lines stay together on a page where they fit on one. */
type NoteBlock = readonly NoteLine[];

const fontOf = (weight: number, size: number) =>
  `${weight} ${size}px ${MARK_FONT_FAMILY}`;

export const isRightToLeft = (text: string): boolean =>
  RIGHT_TO_LEFT.test(FIRST_LETTER.exec(text)?.[0] ?? '');

/** Breaks a word that is wider than the line by itself, such as a link. */
const breakWord = (word: string, fits: (text: string) => boolean): string[] =>
  [...word].reduce<string[]>((parts, letter) => {
    const last = parts[parts.length - 1];

    return last !== undefined && fits(last + letter)
      ? [...parts.slice(0, -1), last + letter]
      : [...parts, letter];
  }, []);

export const wrapText = (
  text: string,
  fits: (line: string) => boolean,
): string[] =>
  text.split('\n').flatMap((paragraph) =>
    paragraph
      .split(' ')
      .flatMap((word) => (fits(word) ? [word] : breakWord(word, fits)))
      .reduce<string[]>((lines, word) => {
        const last = lines[lines.length - 1];
        const longer = last === undefined ? word : `${last} ${word}`;

        return last !== undefined && fits(longer)
          ? [...lines.slice(0, -1), longer]
          : [...lines, word];
      }, []),
  );

const layOut = (
  context: CopyContext,
  notes: readonly CopyNote[],
  width: number,
): NoteBlock[] => {
  const room = width * (1 - MARGIN * 2);

  return notes.map(({ number, place, text }) => {
    context.font = fontOf(TEXT_WEIGHT, width * TEXT_SIZE);

    return [
      { isPlace: true, isRightToLeft: false, text: `${number}. ${place}` },
      ...text.split('\n').flatMap((paragraph) =>
        wrapText(
          paragraph,
          (line) => context.measureText(line).width <= room,
        ).map((line) => ({
          isPlace: false,
          isRightToLeft: isRightToLeft(paragraph),
          text: line,
        })),
      ),
    ];
  });
};

const heightOf = (block: NoteBlock) => block.length * LINE_HEIGHT + NOTE_GAP;

/** How high a list of notes is with its margins, in page widths. */
export const measureNotes = (
  context: CopyContext,
  notes: readonly CopyNote[],
  width: number,
): number =>
  layOut(context, notes, width).reduce(
    (height, block) => height + heightOf(block),
    TITLE_HEIGHT + MARGIN * 2,
  );

/**
 * Writes notes from `top` down, as many as fit, and returns the ones left for
 * the next page. One that is longer than a whole page goes on there too.
 */
export const paintNotes = (options: {
  context: CopyContext;
  notes: readonly CopyNote[];
  size: { height: number; width: number };
  top: number;
}): CopyNote[] => {
  const { context, notes, size, top } = options;
  const { height, width } = size;
  const bottom = height - width * MARGIN;
  const startY = top + width * (MARGIN + TITLE_SIZE);
  let y = top + width * (MARGIN + TITLE_HEIGHT);

  context.direction = 'ltr';
  context.textAlign = 'left';
  context.fillStyle = appTheme.colors.bg;
  context.font = fontOf(PLACE_WEIGHT, width * TITLE_SIZE);
  context.fillText(NOTES_TITLE, width * MARGIN, startY);

  const blocks = layOut(context, notes, width);
  const isFirst = (index: number) => index === 0;

  for (const [index, block] of blocks.entries()) {
    if (!isFirst(index) && y + width * heightOf(block) > bottom) {
      return notes.slice(index);
    }

    for (const [lineIndex, line] of block.entries()) {
      if (y > bottom) {
        // Only a first note gets here: it is longer than the page.
        const rest = block
          .slice(lineIndex)
          .map(({ text }) => text)
          .join(' ');
        const note = notes[index];

        return note
          ? [{ ...note, text: rest }, ...notes.slice(index + 1)]
          : notes.slice(index + 1);
      }

      context.direction = line.isRightToLeft ? 'rtl' : 'ltr';
      context.textAlign = line.isRightToLeft ? 'right' : 'left';
      context.font = fontOf(
        line.isPlace ? PLACE_WEIGHT : TEXT_WEIGHT,
        width * TEXT_SIZE,
      );
      context.fillText(
        line.text,
        width * (line.isRightToLeft ? 1 - MARGIN : MARGIN),
        y,
      );
      y += width * LINE_HEIGHT;
    }

    y += width * NOTE_GAP;
  }

  return [];
};
