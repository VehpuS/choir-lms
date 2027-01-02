import type { ScorePart } from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildCommentMark } from '../mark-test-fixtures.js';
import { buildCommentRows } from './comment-rows-model.js';

const PARTS: readonly ScorePart[] = [
  { id: 'P1', index: 0, kind: 'vocal', name: 'Soprano' },
  { id: 'P2', index: 1, kind: 'vocal', name: 'Alto' },
];
// Starts with a pickup, which scores number 0.
const SCORE = {
  bars: { barCount: 4, barLabels: ['0', '1', '2', '3'] },
  parts: PARTS,
  resolved: { visible: PARTS.slice(0, 1) },
};
const onStaff = (id: string, partId: string, x: number) =>
  buildCommentMark({
    anchor: { kind: 'staff', partId, staff: 0 },
    at: [x, -2],
    id,
    text: id,
  });

const placesOf = (rows: ReturnType<typeof buildCommentRows>) =>
  rows.map(({ detail, id }) => [id, detail]);

describe('buildCommentRows', () => {
  it('lists a score by bar, then from the top staff down', () => {
    const rows = buildCommentRows(
      [
        onStaff('late', 'P1', 3.2),
        onStaff('low', 'P2', 2.1),
        onStaff('high', 'P1', 2.9),
        onStaff('clef', 'P1', 0.4),
      ],
      SCORE,
    );

    assert.deepEqual(placesOf(rows), [
      ['clef', 'Bar 0 · Soprano'],
      ['high', 'Bar 1 · Soprano'],
      ['low', 'Bar 1 · Alto · hidden now'],
      ['late', 'Bar 2 · Soprano'],
    ]);
    assert.deepEqual(
      rows.map(({ hiddenPartKey }) => hiddenPartKey),
      [undefined, undefined, '1:Alto', undefined],
    );
  });

  it('lists a PDF by page, then down the page', () => {
    const onPage = (id: string, page: number, y: number) =>
      buildCommentMark({ anchor: { kind: 'page', page }, at: [0.5, y], id });

    assert.deepEqual(
      placesOf(
        buildCommentRows(
          [onPage('c', 2, 0.1), onPage('b', 0, 0.9), onPage('a', 0, 0.2)],
          null,
        ),
      ),
      [
        ['a', 'Page 1'],
        ['b', 'Page 1'],
        ['c', 'Page 3'],
      ],
    );
  });

  it('says only the bar where the part is not known', () => {
    assert.deepEqual(
      placesOf(buildCommentRows([onStaff('lost', 'staff:3', 9)], SCORE)),
      [['lost', 'Bar 3']],
    );
  });

  it('waits for the score before it names places in it', () => {
    assert.deepEqual(buildCommentRows([onStaff('a', 'P1', 1)], null), []);
  });
});
