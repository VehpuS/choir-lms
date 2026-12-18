/// <reference types="node" />

import {
  createCompositePlayableItem,
  createLoopPlayableItem,
  createTrackPlayableItem,
} from '@org/audio-library-models';
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PLAYABLE_SOURCE } from '../../../test-utils/library-test-fixtures.js';
import {
  isCompositeOwnedItem,
  resolveNowPlayingAddMarkerRequest,
  resolveNowPlayingMakeLoopRequest,
} from './now-playing-menu-model.js';

describe('now playing menu model', () => {
  it('starts a new loop on the active track at the playhead', () => {
    assert.deepEqual(
      resolveNowPlayingMakeLoopRequest({
        activePlayableItem: createTrackPlayableItem(PLAYABLE_SOURCE),
        playbackPositionSeconds: 12.34,
      }),
      { sourceId: PLAYABLE_SOURCE.id, startMs: 12340 },
    );
  });

  it('offers nothing for a track whose source is unavailable', () => {
    assert.equal(
      resolveNowPlayingMakeLoopRequest({
        activePlayableItem: createTrackPlayableItem({
          ...PLAYABLE_SOURCE,
          availability: { reason: 'missing', status: 'unavailable' },
        } as typeof PLAYABLE_SOURCE),
        playbackPositionSeconds: 3,
      }),
      null,
    );
  });
});

describe('now playing add marker request', () => {
  it('adds to the playing track, addressed by its source', () => {
    assert.deepEqual(
      resolveNowPlayingAddMarkerRequest({
        activePlayableItem: createTrackPlayableItem(PLAYABLE_SOURCE),
        isSaved: true,
      }),
      { action: 'add-marker-here', id: PLAYABLE_SOURCE.id, kind: 'track' },
    );
  });

  it('addresses a playing loop by its own id', () => {
    assert.deepEqual(
      resolveNowPlayingAddMarkerRequest({
        activePlayableItem: {
          kind: 'loop',
          loopId: 'loop-1',
          sourceId: PLAYABLE_SOURCE.id,
        },
        isSaved: true,
      }),
      { action: 'add-marker-here', id: 'loop-1', kind: 'loop' },
    );
  });

  it('offers nothing for an item that is not saved', () => {
    assert.equal(
      resolveNowPlayingAddMarkerRequest({
        activePlayableItem: createTrackPlayableItem(PLAYABLE_SOURCE),
        isSaved: false,
      }),
      null,
    );
  });
});

describe('now playing menu model for a recording item', () => {
  it('offers no new loop while a recording is the active item', () => {
    assert.equal(
      resolveNowPlayingMakeLoopRequest({
        activePlayableItem: {
          ...createTrackPlayableItem(PLAYABLE_SOURCE),
          transform: undefined,
          recordingId: 'r1',
        },
        playbackPositionSeconds: 3,
      }),
      null,
    );
  });
});

describe('now playing menu model for a composite', () => {
  const composite = createCompositePlayableItem(
    {
      createdAt: '2026-12-18T00:00:00.000Z',
      id: 'composite-1',
      name: 'Choir mix',
      stems: [],
    },
    { durationMs: 120_000 },
  );

  it('starts a new loop on the playing composite at the playhead', () => {
    assert.deepEqual(
      resolveNowPlayingMakeLoopRequest({
        activePlayableItem: composite,
        playbackPositionSeconds: 30,
      }),
      { sourceId: 'composite-1', startMs: 30_000 },
    );
  });

  it('adds a marker to the composite by its id, though it is not a saved track', () => {
    assert.deepEqual(
      resolveNowPlayingAddMarkerRequest({
        activePlayableItem: composite,
        isSaved: false,
      }),
      { action: 'add-marker-here', id: 'composite-1', kind: 'track' },
    );
  });

  it('tells a composite and its loops apart from tracks, which have recordings', () => {
    const loop = createLoopPlayableItem(
      {
        createdAt: '2026-12-18T00:00:00.000Z',
        endMs: 20_000,
        id: 'loop-1',
        name: 'Bridge',
        ownerId: 'local',
        ownerKind: 'composite',
        sourceId: 'composite-1',
        sourceName: 'Choir mix',
        startMs: 10_000,
        updatedAt: '2026-12-18T00:00:00.000Z',
      },
      composite.source,
    );

    assert.equal(isCompositeOwnedItem(composite), true);
    assert.equal(isCompositeOwnedItem(loop), true);
    assert.equal(
      isCompositeOwnedItem(createTrackPlayableItem(PLAYABLE_SOURCE)),
      false,
    );
  });
});
