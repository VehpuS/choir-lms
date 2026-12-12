import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createLibraryBundleFixture } from './library-bundle-fixtures.ts';
import type { LibraryBundleParseResult } from './library-bundle.ts';
import { parseLibraryBundle } from './library-bundle-parser.ts';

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

describe('intros in a library bundle', () => {
  it('reads intros on tracks and loops', () => {
    const intro = {
      leadIn: {
        kind: 'count',
        unit: 'bars',
        length: 2,
        accentDownbeat: true,
        showVisualCount: true,
      },
      tempo: { bpm: 96, beatsPerBar: 4, beatUnit: 4, source: 'manual' },
      trimStartMs: 1400,
    };
    const result = parseChanged((bundle) => {
      bundle.sources[0].intro = intro;
      bundle.loops[0].intro = intro;
    });

    assert.equal(result.droppedTotal, 0);
    assert.deepEqual(result.bundle.sources[0].intro, intro);
    // A loop's own startMs is its trim, so a trim on a loop is not kept.
    assert.deepEqual(result.bundle.loops[0].intro, {
      leadIn: intro.leadIn,
      tempo: intro.tempo,
    });
  });

  it('drops a malformed intro without dropping its track or loop', () => {
    const result = parseChanged((bundle) => {
      bundle.sources[0].intro = { tempo: { bpm: 'fast' } };
      bundle.loops[0].intro = 'count in';
    });

    assert.equal(result.droppedTotal, 0);
    assert.equal('intro' in result.bundle.sources[0], false);
    assert.equal('intro' in result.bundle.loops[0], false);
  });
});
