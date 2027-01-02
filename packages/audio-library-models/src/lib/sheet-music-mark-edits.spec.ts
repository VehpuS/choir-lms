import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  addSheetMusicMarks,
  changeMarks,
  continueChange,
  createMarkHistory,
  createSheetMusicMarkId,
  redoMarks,
  removeSheetMusicMarks,
  replaceSheetMusicMarks,
  thinStroke,
  undoMarks,
} from './sheet-music-mark-edits.ts';
import {
  buildStrokeMark,
  buildTextMark,
} from './sheet-music-marks-fixtures.ts';
import { MAX_MARKS_PER_FILE, type MarkPoint } from './sheet-music-marks.ts';

const pen = buildStrokeMark();
const text = buildTextMark();

describe('mark edits', () => {
  it('adds, replaces in place and removes', () => {
    const marks = addSheetMusicMarks([pen], [text]);

    assert.deepEqual(marks, [pen, text]);

    const blue = { ...pen, color: '#1f5fd6' };

    assert.deepEqual(replaceSheetMusicMarks(marks, [blue]), [blue, text]);
    assert.deepEqual(removeSheetMusicMarks(marks, new Set([pen.id])), [text]);
  });

  it('adds nothing to a full file', () => {
    const full = Array.from({ length: MAX_MARKS_PER_FILE }, (_, index) =>
      buildTextMark({ id: `${index}` }),
    );

    assert.equal(addSheetMusicMarks(full, [pen]).length, MAX_MARKS_PER_FILE);
    // Half of a copied passage would be worse than none.
    assert.equal(
      addSheetMusicMarks(full.slice(1), [pen, text]).length,
      MAX_MARKS_PER_FILE - 1,
    );
  });

  it('makes a new id each time', () => {
    const ids = new Set(Array.from({ length: 50 }, createSheetMusicMarkId));

    assert.equal(ids.size, 50);
  });
});

describe('mark history', () => {
  it('goes back and forward one change at a time', () => {
    const drawn = changeMarks(createMarkHistory([]), [pen]);
    const written = changeMarks(drawn, [pen, text]);

    assert.deepEqual(undoMarks(written).marks, [pen]);
    assert.deepEqual(undoMarks(undoMarks(written)).marks, []);
    assert.deepEqual(redoMarks(undoMarks(written)).marks, [pen, text]);
  });

  it('forgets what could be redone once something else is done', () => {
    const undone = undoMarks(changeMarks(createMarkHistory([]), [pen]));

    assert.deepEqual(redoMarks(changeMarks(undone, [text])).marks, [text]);
  });

  it('counts a dragged slider as one change', () => {
    const start = createMarkHistory([pen]);
    const dragged = continueChange(changeMarks(start, [{ ...pen, width: 4 }]), [
      { ...pen, width: 9 },
    ]);

    assert.deepEqual(dragged.marks, [{ ...pen, width: 9 }]);
    assert.deepEqual(undoMarks(dragged).marks, [pen]);
  });

  it('stays as it is with nothing to undo or redo', () => {
    const start = createMarkHistory([pen]);

    assert.equal(undoMarks(start), start);
    assert.equal(redoMarks(start), start);
  });
});

describe('thinStroke', () => {
  it('keeps the ends and corners and drops what lies on the line', () => {
    const points: MarkPoint[] = [
      [0, 0],
      [5, 0.1],
      [10, 0],
      [10, 5],
      [10, 10],
    ];

    assert.deepEqual(thinStroke(points, 0.5), [
      [0, 0],
      [10, 0],
      [10, 10],
    ]);
  });

  it('keeps a closed loop open to view', () => {
    const circle = Array.from({ length: 200 }, (_, index): MarkPoint => {
      const angle = (index / 199) * 2 * Math.PI;

      return [50 * Math.cos(angle), 50 * Math.sin(angle)];
    });
    const thin = thinStroke(circle, 0.5);

    assert.ok(thin.length > 10 && thin.length < 60, `${thin.length} points`);
  });

  it('leaves a dot and a line alone, and copes with a very long scribble', () => {
    assert.deepEqual(thinStroke([[1, 1]], 1), [[1, 1]]);

    const scribble = Array.from(
      { length: 3000 },
      (_, index): MarkPoint => [index, index % 2],
    );

    assert.ok(thinStroke(scribble, 0.1).length > 1000);
  });
});
