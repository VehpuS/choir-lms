import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  isCompositeShortened,
  trimCompositeLoopToLength,
} from './composite-loop-trim.ts';
import type { NamedLoop } from './rehearsal-domain.ts';

const NOW = '2026-12-18T13:00:00.000Z';

const loop = (startMs: number, endMs: number): NamedLoop => ({
  id: 'loop-1',
  name: 'Bridge',
  sourceId: 'c1',
  sourceName: 'Ubi caritas',
  ownerKind: 'composite',
  startMs,
  endMs,
  ownerId: 'owner',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
});

describe('isCompositeShortened', () => {
  it('is true only when both lengths are known and the new one is shorter', () => {
    assert.equal(isCompositeShortened(10_000, 8_000), true);
    assert.equal(isCompositeShortened(10_000, 10_000), false);
    assert.equal(isCompositeShortened(8_000, 10_000), false);
    assert.equal(isCompositeShortened(undefined, 8_000), false);
    assert.equal(isCompositeShortened(10_000, undefined), false);
  });
});

describe('trimCompositeLoopToLength', () => {
  const options = { pastEnd: 'move-to-end', now: NOW } as const;

  it('leaves a loop that ends inside the composite alone', () => {
    assert.deepEqual(
      trimCompositeLoopToLength(loop(1_000, 8_000), 8_000, options),
      {
        outcome: 'unchanged',
      },
    );
  });

  it('ends a loop that runs past the new end at that end', () => {
    assert.deepEqual(
      trimCompositeLoopToLength(loop(5_000, 12_000), 8_000, options),
      {
        outcome: 'trimmed',
        loop: { ...loop(5_000, 8_000), updatedAt: NOW },
      },
    );
  });

  it('moves a loop past the end to the end, keeping its length', () => {
    assert.deepEqual(
      trimCompositeLoopToLength(loop(9_000, 12_000), 8_000, options),
      {
        outcome: 'trimmed',
        loop: { ...loop(5_000, 8_000), updatedAt: NOW },
      },
    );
  });

  it('moves a loop longer than the composite to cover all of it', () => {
    assert.deepEqual(
      trimCompositeLoopToLength(loop(9_000, 20_000), 8_000, options),
      {
        outcome: 'trimmed',
        loop: { ...loop(0, 8_000), updatedAt: NOW },
      },
    );
  });

  it('removes a loop past the end under the remove rule', () => {
    assert.deepEqual(
      trimCompositeLoopToLength(loop(8_000, 12_000), 8_000, {
        pastEnd: 'remove',
        now: NOW,
      }),
      { outcome: 'removed' },
    );
  });

  it('keeps a loop past the end as it is under the keep rule', () => {
    assert.deepEqual(
      trimCompositeLoopToLength(loop(9_000, 12_000), 8_000, {
        pastEnd: 'keep',
        now: NOW,
      }),
      { outcome: 'unchanged' },
    );
  });
});
