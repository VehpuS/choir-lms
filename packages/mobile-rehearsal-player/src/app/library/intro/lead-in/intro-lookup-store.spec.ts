import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  getIntroLookup,
  hasOwnIntro,
  setIntroLookupSources,
} from './intro-lookup-store.js';

const intro = { count: { bpm: 90, beatsPerBar: 4, bars: 1 } } as never;

describe('intro lookup store', () => {
  it('finds tracks and loops by id from the latest lists', () => {
    setIntroLookupSources({
      tracks: [{ id: 'track-1', intro }],
      loops: [{ id: 'loop-1', intro }],
    });

    assert.equal(getIntroLookup().track('track-1')?.intro, intro);
    assert.equal(getIntroLookup().loop('loop-1')?.intro, intro);
    assert.equal(getIntroLookup().track('missing'), undefined);

    setIntroLookupSources({ tracks: [], loops: [] });

    assert.equal(getIntroLookup().track('track-1'), undefined);
  });

  it("tells whether an item has its own intro, a loop's by its loop", () => {
    setIntroLookupSources({
      tracks: [{ id: 'track-1', intro }, { id: 'track-2' }],
      loops: [{ id: 'loop-1' }],
    });

    assert.equal(hasOwnIntro({ kind: 'track', sourceId: 'track-1' }), true);
    assert.equal(hasOwnIntro({ kind: 'track', sourceId: 'track-2' }), false);
    assert.equal(
      hasOwnIntro({ kind: 'loop', loopId: 'loop-1', sourceId: 'track-1' }),
      false,
    );
    assert.equal(hasOwnIntro({ kind: 'track', sourceId: 'missing' }), false);

    setIntroLookupSources({ tracks: [], loops: [] });
  });
});
