import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  COMPOSITE_MIME_TYPE,
  isCompositeOwnedItem,
  isItemOfComposite,
} from './composite-source-kind.ts';

const COMPOSITE_SOURCE = { mimeType: COMPOSITE_MIME_TYPE };
const TRACK_SOURCE = { mimeType: 'audio/mpeg' };

describe('isCompositeOwnedItem', () => {
  it("counts a composite and a loop over a composite's source", () => {
    assert.equal(
      isCompositeOwnedItem({
        kind: 'composite' as const,
        source: COMPOSITE_SOURCE,
      }),
      true,
    );
    assert.equal(
      isCompositeOwnedItem({ kind: 'loop' as const, source: COMPOSITE_SOURCE }),
      true,
    );
  });

  it('does not count a track or a loop of a track', () => {
    assert.equal(
      isCompositeOwnedItem({ kind: 'track' as const, source: TRACK_SOURCE }),
      false,
    );
    assert.equal(
      isCompositeOwnedItem({ kind: 'loop' as const, source: TRACK_SOURCE }),
      false,
    );
  });
});

describe('isItemOfComposite', () => {
  it("matches the composite's own loops only", () => {
    const loop = {
      kind: 'loop' as const,
      source: COMPOSITE_SOURCE,
      sourceId: 'c1',
    };

    assert.equal(isItemOfComposite(loop, 'c1'), true);
    assert.equal(isItemOfComposite(loop, 'c2'), false);
    assert.equal(
      isItemOfComposite(
        { kind: 'track' as const, source: TRACK_SOURCE, sourceId: 'c1' },
        'c1',
      ),
      false,
    );
  });
});
