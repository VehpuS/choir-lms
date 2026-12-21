/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createStickyHeaderStore } from './sticky-header-store.js';

describe('sticky header store', () => {
  it('publishes content and pinned state, skipping repeats', () => {
    const store = createStickyHeaderStore();
    const seen: string[] = [];

    store.subscribe(() => {
      const { content, isPinned } = store.getSnapshot();
      seen.push(`${String(content)}:${String(isPinned)}`);
    });
    store.setContent('header');
    store.setContent('header');
    store.setPinned(true);
    store.setPinned(true);
    store.setPinned(false);
    store.setContent(null);

    assert.deepEqual(seen, [
      'header:false',
      'header:true',
      'header:false',
      'null:false',
    ]);
  });

  it('asks layout listeners to measure again when the measurer or layout changes', () => {
    const store = createStickyHeaderStore();
    const measure = () => undefined;
    let requests = 0;
    const unsubscribe = store.subscribeLayout(() => {
      requests += 1;
    });

    store.setMeasure(measure);
    store.setMeasure(measure);
    store.notifyLayout();
    store.setMeasure(null);
    unsubscribe();
    store.notifyLayout();

    assert.equal(requests, 3);
    assert.equal(store.getMeasure(), null);
  });
});
