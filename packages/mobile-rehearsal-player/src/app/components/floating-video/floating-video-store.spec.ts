import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import {
  getFloatingVideoState,
  getTopVideoSurface,
  openVideoSurface,
  resetFloatingVideoStore,
} from './floating-video-store';

const topKind = () => getTopVideoSurface(getFloatingVideoState())?.kind ?? null;

describe('openVideoSurface', () => {
  afterEach(resetFloatingVideoStore);

  it('lets the last thing opened decide, and falls back when it closes', () => {
    const closeViewer = openVideoSurface({ kind: 'viewer' });
    const closeSheet = openVideoSurface({ kind: 'sheet' });

    assert.equal(topKind(), 'sheet');
    closeSheet();
    assert.equal(topKind(), 'viewer');
    closeViewer();
    assert.equal(topKind(), null);
  });

  it('keeps the one on top when something under it closes', () => {
    const closeViewer = openVideoSurface({ kind: 'viewer' });

    openVideoSurface({ kind: 'sheet' });
    closeViewer();

    assert.equal(topKind(), 'sheet');
  });
});
