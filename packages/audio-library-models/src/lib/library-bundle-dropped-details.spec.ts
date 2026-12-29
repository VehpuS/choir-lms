import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createLibraryBundleFixture } from './library-bundle-fixtures.ts';
import type { LibraryBundleParseResult } from './library-bundle.ts';
import { parseLibraryBundle } from './library-bundle-parser.ts';

const AT = '2026-11-09T10:00:00.000Z';

const expectOk = (result: LibraryBundleParseResult) => {
  assert.equal(result.status, 'ok');

  return result as Extract<LibraryBundleParseResult, { status: 'ok' }>;
};

/** The fixture as raw JSON-shaped data, changed by `change`, then parsed. */
// Deliberately untyped: tests damage the fixture in ways the types forbid.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const parseChanged = (change: (bundle: Record<string, any>) => void) => {
  const raw = JSON.parse(JSON.stringify(createLibraryBundleFixture()));

  change(raw);

  return expectOk(parseLibraryBundle(JSON.stringify(raw)));
};

const marker = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: id,
  positionMs: 1000,
  createdAt: AT,
  ...extra,
});

describe('details dropped inside a kept entry', () => {
  it('counts none for a file whose details can all be read', () => {
    const result = parseChanged((bundle) => {
      bundle.sources[0].markers = [marker('m1'), marker('m2')];
      bundle.sources[0].lyrics = {
        text: 'Kyrie eleison',
        updatedAt: AT,
        origin: 'typed',
      };
      bundle.sources[0].intro = { trimStartMs: 1400 };
      bundle.loops[0].intro = { leadIn: { kind: 'silent', seconds: 2 } };
      bundle.composites[0].markers = [marker('m3')];
    });

    assert.equal(result.droppedDetails, 0);
  });

  it('counts a marker without a required field and keeps the other', () => {
    const result = parseChanged((bundle) => {
      bundle.sources[0].markers = [
        marker('m1'),
        marker('m2', { createdAt: undefined }),
      ];
    });

    assert.equal(result.droppedDetails, 1);
    assert.equal(result.droppedTotal, 0);
    assert.deepEqual(
      result.bundle.sources[0]?.markers?.map(({ id }) => id),
      ['m1'],
    );
  });

  it('counts every kind of detail on a track', () => {
    const kinds: Record<string, unknown> = {
      lyrics: 'Kyrie eleison',
      sheetMusic: [{ id: 'score', label: 'Score' }],
      originalLinks: [{ id: 'link', url: 'not a link', addedAt: AT }],
      markers: 'Bar 9',
      intro: { tempo: { bpm: 'fast' }, tone: 'A' },
    };
    const counts = Object.fromEntries(
      Object.entries(kinds).map(([field, value]) => [
        field,
        parseChanged((bundle) => {
          bundle.sources[0][field] = value;
        }).droppedDetails,
      ]),
    );

    assert.deepEqual(counts, {
      lyrics: 1,
      sheetMusic: 1,
      originalLinks: 1,
      markers: 1,
      intro: 2,
    });
  });

  it('counts details on loops and composites', () => {
    const result = parseChanged((bundle) => {
      bundle.loops[0].intro = 'count in';
      bundle.composites[0].markers = [marker('m1', { positionMs: -1 })];
      bundle.composites[0].sheetMusic = [{ id: 'score' }];
    });

    assert.equal(result.droppedDetails, 3);
  });

  it('leaves out the details of an entry that is itself dropped', () => {
    const result = parseChanged((bundle) => {
      bundle.sources.push({
        id: 'no-file',
        name: 'No file',
        lyrics: 'Kyrie eleison',
        createdAt: AT,
      });
    });

    assert.equal(result.dropped.sources, 1);
    assert.equal(result.droppedDetails, 0);
  });

  it('does not count empty or missing values', () => {
    const result = parseChanged((bundle) => {
      bundle.sources[0].lyrics = null;
      bundle.sources[0].markers = [];
      bundle.sources[0].intro = { trimStartMs: 0 };
    });

    assert.equal(result.droppedDetails, 0);
  });
});
