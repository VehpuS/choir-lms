import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buildCommentMark, buildLineMark } from '../marks/mark-test-fixtures';
import {
  createSystemPlaces,
  pageOfBar,
  readPaperPages,
  shareOfSystem,
  type PaperLayout,
} from './score-pages';

const measure = (x: number, width: number, lead = 0.7) => ({
  PositionAndShape: { AbsolutePosition: { x }, Size: { width } },
  beginInstructionsWidth: lead,
  // With 0.7 before and after the notes: 20 on screen.
  minimumStaffEntriesWidth: 18.6,
});
const staffLine = (y: number) => ({
  PositionAndShape: { AbsolutePosition: { y } },
  StaffHeight: 4,
});
// Four bars of two parts on two pages: 1 and 2, then 3 and 4. The second part's
// own measures are at zero, as the library leaves those it did not place.
const rows = [
  [measure(10, 40, 8.7), undefined],
  [measure(50, 30), undefined],
  [measure(10, 40, 8.7), undefined],
  [measure(50, 30), undefined],
];
const LAYOUT: PaperLayout = {
  MeasureList: rows,
  MusicPages: [rows.slice(0, 2), rows.slice(2)].map((GraphicalMeasures) => ({
    MusicSystems: [
      { GraphicalMeasures, StaffLines: [staffLine(20), staffLine(40)] },
    ],
  })),
};
const PARTS = [
  { id: 'P1', staffCount: 1 },
  { id: 'P2', staffCount: 1 },
];
const pages = readPaperPages(LAYOUT, PARTS);
const systemOf = (page: number) => {
  const system = pages[page]?.systems[0];

  assert.ok(system);

  return system;
};
const STAFF = { kind: 'staff', partId: 'P2', staff: 0 } as const;
const xOf = (page: number, x: number) =>
  createSystemPlaces(systemOf(page), 1).toPixel(STAFF, [x, 0])?.x;

describe('a score on paper', () => {
  it('reads the bars of each row, counted through the pages', () => {
    assert.deepEqual(
      pages.map(({ systems }) =>
        systems.map(({ bars, firstBar }) => [firstBar, bars.length]),
      ),
      [[[1, 2]], [[3, 2]]],
    );
    assert.deepEqual(
      [1, 2, 3, 4, 9].map((bar) => pageOfBar(pages, bar)),
      [0, 0, 1, 1, 1],
    );
  });

  it('puts a mark on its part’s staff, in gaps between lines', () => {
    const places = createSystemPlaces(systemOf(0), 2);

    assert.equal(places.toPixel(STAFF, [2, 0])?.y, 800);
    assert.equal(places.toPixel(STAFF, [2, 4])?.y, 880);
    assert.equal(places.unitOf(STAFF), 2);
    assert.equal(places.toPixel({ ...STAFF, partId: 'P9' }, [2, 0]), null);
  });

  it('keeps a mark at its note when the bar is stretched', () => {
    // Bar 2 is 20 wide on screen and 30 on paper: its first note stays 0.7 in.
    assert.equal(Math.round(xOf(0, 2 + 0.7 / 20) ?? 0), 507);
    assert.equal(Math.round(xOf(0, 3 - 1e-9) ?? 0), 800);
  });

  it('allows for the clef that only a row on paper starts with', () => {
    // On screen bar 3 is in the middle of the strip and starts with its notes.
    assert.equal(Math.round(xOf(1, 3 + 0.7 / 20) ?? 0), 187);
    // Bar 1 has its clef on both, so a mark on the clef stays on it.
    assert.equal(Math.round(xOf(0, 1) ?? 0), 100);
  });

  it('cuts a mark that goes on in the next row at their edges', () => {
    const line = buildLineMark({
      anchor: STAFF,
      points: [
        [2.5, 6],
        [3.5, 6],
      ],
    });

    assert.deepEqual(shareOfSystem(line, systemOf(0), 4, 1), { right: 800 });
    assert.deepEqual(shareOfSystem(line, systemOf(1), 4, 1), { left: 187 });
    assert.deepEqual(shareOfSystem(line, systemOf(1), 4, 2), { left: 374 });
  });

  it('gives a mark only to the row that has its bar', () => {
    const comment = buildCommentMark({ anchor: STAFF, at: [4.2, 0] });

    assert.equal(shareOfSystem(comment, systemOf(0), 4, 1), null);
    assert.deepEqual(shareOfSystem(comment, systemOf(1), 4, 1), {});
    // Left of the music and after it belong to the first and last bar.
    assert.deepEqual(
      shareOfSystem({ ...comment, at: [0.4, 0] }, systemOf(0), 4, 1),
      {},
    );
    assert.deepEqual(
      shareOfSystem({ ...comment, at: [5, 0] }, systemOf(1), 4, 1),
      {},
    );
  });

  it('shares the room of bars of rest drawn as one sign', () => {
    const [first, , , last] = rows;
    const [page] = readPaperPages(
      {
        MeasureList: [first, [undefined], [undefined], last],
        MusicPages: [
          {
            MusicSystems: [
              {
                GraphicalMeasures: [first, last],
                StaffLines: [staffLine(20), staffLine(40)],
              },
            ],
          },
        ],
      },
      PARTS,
    );

    assert.deepEqual(
      page?.systems[0]?.bars.map(({ left }) => Math.round(left)),
      [100, 291, 396, 500],
    );
  });
});
