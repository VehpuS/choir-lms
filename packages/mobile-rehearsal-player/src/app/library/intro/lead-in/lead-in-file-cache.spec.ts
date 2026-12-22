import type { LeadInPlan } from '@org/audio-mixing';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createLeadInFileCache } from './lead-in-file-cache.js';

const plan = (totalMs: number) =>
  ({
    totalMs,
    beatMs: null,
    beats: [],
    showVisualCount: false,
    tone: null,
    trackStartMs: totalMs,
    trackOffsetMs: 0,
    trackLeadMs: 0,
  }) satisfies LeadInPlan;

const createCache = (failFor?: number) => {
  const rendered: number[] = [];
  const revoked: string[] = [];
  const cache = createLeadInFileCache({
    render: async (asked) => {
      rendered.push(asked.totalMs);

      if (asked.totalMs === failFor) {
        throw new Error('no decoder');
      }

      return [new Uint8Array([asked.totalMs % 256])];
    },
    createUrl: (parts) => `blob:${parts[0]?.[0] ?? 0}`,
    revokeUrl: (url) => {
      revoked.push(url);
    },
  });

  return { cache, rendered, revoked };
};

describe('lead-in file cache', () => {
  it('renders a plan once and gives the same address again', async () => {
    const { cache, rendered } = createCache();

    assert.equal(await cache.urlFor(plan(1)), 'blob:1');
    assert.equal(await cache.urlFor(plan(1)), 'blob:1');
    assert.deepEqual(rendered, [1]);
  });

  it('keeps the last four and frees the oldest', async () => {
    const { cache, revoked } = createCache();

    for (const totalMs of [1, 2, 3, 4, 5]) {
      await cache.urlFor(plan(totalMs));
    }

    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.deepEqual(revoked, ['blob:1']);
  });

  it('gives null for a plan it cannot render, and tries again later', async () => {
    const { cache, rendered } = createCache(7);

    assert.equal(await cache.urlFor(plan(7)), null);
    assert.equal(await cache.urlFor(plan(7)), null);
    assert.deepEqual(rendered, [7, 7]);
  });

  it('tells whether a plan is rendered already, without waiting', async () => {
    const { cache } = createCache();

    assert.equal(cache.readyUrl(plan(3)), null);

    const pending = cache.urlFor(plan(3));

    assert.equal(cache.readyUrl(plan(3)), null);
    await pending;
    assert.equal(cache.readyUrl(plan(3)), 'blob:3');
  });
});
