import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { hasStaleCompositeLoops } from './composite-loop-staleness';

const compositeLoop = {
  ownerKind: 'composite' as const,
  sourceId: 'c1',
  sourceName: 'Ubi caritas',
};

describe('hasStaleCompositeLoops', () => {
  it('is fresh while every composite loop matches its composite', () => {
    assert.equal(
      hasStaleCompositeLoops(
        [compositeLoop, { sourceId: 't1', sourceName: 'Soprano' }],
        [{ id: 'c1', name: 'Ubi caritas' }],
      ),
      false,
    );
  });

  it('is stale when the composite was renamed or deleted', () => {
    assert.equal(
      hasStaleCompositeLoops([compositeLoop], [{ id: 'c1', name: 'Ubi' }]),
      true,
    );
    assert.equal(
      hasStaleCompositeLoops([compositeLoop], [{ id: 'c2', name: 'Other' }]),
      true,
    );
  });

  it('is stale once the last composite is deleted and the list is known to be empty', () => {
    assert.equal(
      hasStaleCompositeLoops([compositeLoop], [], { compositesKnown: true }),
      true,
    );
  });

  it('says nothing before the composites are read, or for track loops', () => {
    assert.equal(hasStaleCompositeLoops([compositeLoop], []), false);
    assert.equal(
      hasStaleCompositeLoops(
        [{ sourceId: 't1', sourceName: 'Soprano' }],
        [{ id: 'c1', name: 'Ubi caritas' }],
      ),
      false,
    );
  });
});
