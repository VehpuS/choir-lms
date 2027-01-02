import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createFakeCanvas } from './copy-test-helpers';
import {
  isRightToLeft,
  measureNotes,
  paintNotes,
  wrapText,
  type CopyNote,
} from './paint-notes';

const WIDTH = 1000;
const note = (number: number, text = 'Breathe'): CopyNote => ({
  number,
  place: `Bar ${number}`,
  text,
});
const write = (notes: readonly CopyNote[], height: number) => {
  const { calls, context } = createFakeCanvas();
  const rest = paintNotes({
    context,
    notes,
    size: { height, width: WIDTH },
    top: 0,
  });

  return {
    lines: calls.map(({ values }) => values[0]),
    rest: rest.map(({ number }) => number),
    calls,
  };
};

describe('wrapText', () => {
  const fits = (line: string) => line.length <= 10;

  it('breaks between words, and inside one only when it has to', () => {
    assert.deepEqual(wrapText('hold back until the end', fits), [
      'hold back',
      'until the',
      'end',
    ]);
    assert.deepEqual(wrapText('see abcdefghijklmn', fits), [
      'see',
      'abcdefghij',
      'klmn',
    ]);
    assert.deepEqual(wrapText('one\n\ntwo', fits), ['one', '', 'two']);
  });
});

describe('isRightToLeft', () => {
  it('goes by the first letter', () => {
    assert.equal(isRightToLeft('12. לנשום here'), true);
    assert.equal(isRightToLeft('Breathe לנשום'), false);
    assert.equal(isRightToLeft('12'), false);
  });
});

describe('paintNotes', () => {
  it('writes each comment under its number and place', () => {
    const { lines, rest } = write([note(1), note(2, 'Hold')], 2000);

    assert.deepEqual(lines, [
      'Comments',
      '1. Bar 1',
      'Breathe',
      '2. Bar 2',
      'Hold',
    ]);
    assert.deepEqual(rest, []);
  });

  it('starts a Hebrew comment at the right edge', () => {
    const { calls } = write([note(1, 'לנשום')], 2000);

    assert.deepEqual(
      calls
        .slice(1)
        .map(({ direction, values }) => [
          direction,
          Math.round(Number(values[1])),
        ]),
      [
        ['ltr', 70],
        ['rtl', 930],
      ],
    );
  });

  it('fits in the height it measured, and not in less', () => {
    const notes = [1, 2, 3, 4].map((number) =>
      note(number, 'word '.repeat(60)),
    );
    const height =
      measureNotes(createFakeCanvas().context, notes, WIDTH) * WIDTH;

    assert.deepEqual(write(notes, Math.ceil(height)).rest, []);
    assert.deepEqual(write(notes, height - 60).rest, [4]);
  });

  it('carries a comment longer than a page over, and loses no word', () => {
    const words = Array.from({ length: 400 }, (_, index) => `w${index}`);
    const first = write([note(1, words.join(' ')), note(2)], 600);

    assert.deepEqual(first.rest, [1, 2]);

    const { calls, context } = createFakeCanvas();
    let rest: CopyNote[] = [note(1, words.join(' ')), note(2)];
    let pages = 0;

    while (rest.length > 0 && pages < 50) {
      rest = paintNotes({
        context,
        notes: rest,
        size: { height: 600, width: WIDTH },
        top: 0,
      });
      pages += 1;
    }

    assert.ok(pages > 1 && pages < 50);
    assert.deepEqual(
      calls.flatMap(({ values }) => String(values[0]).match(/w\d+/g) ?? []),
      words,
    );
  });
});
