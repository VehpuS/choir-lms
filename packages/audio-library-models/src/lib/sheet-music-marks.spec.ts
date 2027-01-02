import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildCommentMark,
  buildStrokeMark,
  buildTextMark,
} from './sheet-music-marks-fixtures.ts';
import {
  MARK_SIZE_RANGES,
  MAX_MARK_POINTS,
  MAX_MARK_TEXT_LENGTH,
  countSheetMusicMarks,
  mergeSheetMusicMarks,
  normalizeMarkText,
  parseSheetMusicFileMarks,
  parseSheetMusicFileMarksList,
  parseSheetMusicMark,
  parseSheetMusicMarks,
} from './sheet-music-marks.ts';

const DRIVE = { kind: 'drive', fileId: 'drive-1', name: 'Kyrie.pdf' } as const;

describe('parseSheetMusicMark', () => {
  it('reads back every kind of mark as it was stored', () => {
    for (const mark of [
      buildStrokeMark(),
      buildStrokeMark({ kind: 'highlight', width: 18 }),
      buildTextMark(),
      buildCommentMark(),
    ]) {
      assert.deepEqual(
        parseSheetMusicMark(JSON.parse(JSON.stringify(mark))),
        mark,
      );
    }
  });

  it('refuses a mark that cannot be drawn', () => {
    for (const broken of [
      null,
      'mark',
      { ...buildStrokeMark(), id: '' },
      { ...buildStrokeMark(), points: [] },
      { ...buildStrokeMark(), points: [['a', 1]] },
      { ...buildStrokeMark(), width: 'wide' },
      { ...buildStrokeMark(), color: 'red' },
      { ...buildStrokeMark(), color: '#d92d20;background:url(x)' },
      { ...buildStrokeMark(), kind: 'stamp' },
      { ...buildStrokeMark(), anchor: { kind: 'page', page: -1 } },
      { ...buildStrokeMark(), anchor: { kind: 'staff', staff: 0 } },
      { ...buildTextMark(), at: [1] },
      { ...buildTextMark(), text: '   ' },
      { ...buildCommentMark(), text: undefined },
    ]) {
      assert.equal(parseSheetMusicMark(broken), null, JSON.stringify(broken));
    }
  });

  it('holds sizes, text and points to their limits', () => {
    const wide = parseSheetMusicMark(buildStrokeMark({ width: 900 }));
    const long = parseSheetMusicMark(buildTextMark({ text: 'a'.repeat(999) }));
    const scribble = parseSheetMusicMark(
      buildStrokeMark({
        points: Array.from({ length: MAX_MARK_POINTS + 5 }, (_, x) => [x, 0]),
      }),
    );

    assert.equal(wide?.kind === 'pen' && wide.width, MARK_SIZE_RANGES.pen.max);
    assert.equal(
      long?.kind === 'text' && long.text.length,
      MAX_MARK_TEXT_LENGTH,
    );
    assert.equal(
      scribble?.kind === 'pen' && scribble.points.length,
      MAX_MARK_POINTS,
    );
  });

  it('drops only the unreadable points of a stroke', () => {
    const mark = parseSheetMusicMark({
      ...buildStrokeMark(),
      points: [[1, 2], [Number.NaN, 1], null, [3.123456, 4]],
    });

    assert.deepEqual(mark?.kind === 'pen' && mark.points, [
      [1, 2],
      [3.1235, 4],
    ]);
  });
});

describe('a file’s marks', () => {
  it('keeps the readable marks, each id once', () => {
    assert.deepEqual(
      parseSheetMusicMarks([
        buildStrokeMark(),
        { id: 'broken' },
        buildStrokeMark({ color: '#111111' }),
        buildTextMark(),
      ]),
      [buildStrokeMark(), buildTextMark()],
    );
    assert.deepEqual(parseSheetMusicMarks('nothing'), []);
  });

  it('needs a file and at least one mark', () => {
    assert.equal(
      parseSheetMusicFileMarks({ location: { kind: 'disk' }, marks: [] }),
      null,
    );
    assert.equal(
      parseSheetMusicFileMarks({ location: DRIVE, marks: [] }),
      null,
    );
    assert.deepEqual(
      parseSheetMusicFileMarks({ location: DRIVE, marks: [buildTextMark()] }),
      { location: DRIVE, marks: [buildTextMark()] },
    );
  });

  it('puts together a file listed twice, whatever it is called', () => {
    assert.deepEqual(
      parseSheetMusicFileMarksList([
        { location: DRIVE, marks: [buildTextMark()] },
        {
          location: { ...DRIVE, name: 'Renamed.pdf' },
          marks: [buildTextMark(), buildCommentMark()],
        },
      ]),
      [{ location: DRIVE, marks: [buildTextMark(), buildCommentMark()] }],
    );
  });

  it('keeps the mark that is already here when one with its id is added', () => {
    const here = buildTextMark({ text: 'changed here' });

    assert.deepEqual(
      mergeSheetMusicMarks([here], [buildTextMark(), buildCommentMark()]),
      [here, buildCommentMark()],
    );
  });

  it('counts what is marked', () => {
    assert.deepEqual(
      countSheetMusicMarks([
        { marks: [buildStrokeMark(), buildTextMark()] },
        { marks: [buildStrokeMark({ kind: 'highlight' }), buildCommentMark()] },
        { marks: [] },
      ]),
      { comments: 1, drawn: 2, files: 2, texts: 1 },
    );
  });
});

describe('normalizeMarkText', () => {
  it('trims, and answers nothing for blank text', () => {
    assert.equal(normalizeMarkText('text', '  ppp '), 'ppp');
    assert.equal(normalizeMarkText('comment', ' \n '), undefined);
  });

  it('keeps a text on one line and a comment’s line breaks', () => {
    assert.equal(normalizeMarkText('text', 'soft\nhere'), 'soft here');
    assert.equal(normalizeMarkText('comment', 'soft\nhere'), 'soft\nhere');
  });
});
