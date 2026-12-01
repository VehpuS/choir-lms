import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createLoopPlayableItem,
  type PlayableItem,
} from '@org/audio-library-models';

import { PLAYABLE_SOURCE } from '../../../test-utils/library-test-fixtures.js';
import { createTransientPlaybackSessionFromItems } from '../../playlists/utils/playlist-playback-queue-state.js';
import { resolveNextQueueItemPrefetchRequest } from './saved-track-next-item-prefetch.js';

const ACCESS_TOKEN = 'token-1';

const createItem = (id: string, driveFileId: string): PlayableItem => {
  return createLoopPlayableItem(
    {
      createdAt: '2026-05-12T00:00:00.000Z',
      endMs: 20000,
      id,
      name: id,
      parentTrack: { id: `drive:${driveFileId}`, name: `${driveFileId}.mp3` },
      sourceId: `drive:${driveFileId}`,
      startMs: 10000,
    } as never,
    { ...PLAYABLE_SOURCE, driveFileId, id: `drive:${driveFileId}` },
  );
};

const createSession = (items: PlayableItem[], currentIndex = 0) => {
  return {
    ...createTransientPlaybackSessionFromItems({ items, repeatMode: 'off' }),
    currentIndex,
  };
};

describe('resolveNextQueueItemPrefetchRequest', () => {
  it('asks for the next item with the sign-in headers and content version', () => {
    const request = resolveNextQueueItemPrefetchRequest({
      accessToken: ACCESS_TOKEN,
      session: createSession([
        createItem('a', 'file-a'),
        createItem('b', 'file-b'),
      ]),
    });

    assert.deepEqual(request?.headers, {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
    });
    assert.match(request?.url ?? '', /file-b/);
    assert.equal(request?.version, PLAYABLE_SOURCE.modifiedTime);
  });

  it('asks for nothing at the end of the queue', () => {
    const request = resolveNextQueueItemPrefetchRequest({
      accessToken: ACCESS_TOKEN,
      session: createSession(
        [createItem('a', 'file-a'), createItem('b', 'file-b')],
        1,
      ),
    });

    assert.equal(request, null);
  });

  it('asks for nothing when the next item is another range of the same file', () => {
    const request = resolveNextQueueItemPrefetchRequest({
      accessToken: ACCESS_TOKEN,
      session: createSession([
        createItem('a', 'file-a'),
        createItem('b', 'file-a'),
      ]),
    });

    assert.equal(request, null);
  });

  it('asks for nothing without a session or a sign-in', () => {
    const session = createSession([
      createItem('a', 'file-a'),
      createItem('b', 'file-b'),
    ]);

    assert.equal(
      resolveNextQueueItemPrefetchRequest({
        accessToken: ACCESS_TOKEN,
        session: null,
      }),
      null,
    );
    assert.equal(
      resolveNextQueueItemPrefetchRequest({ accessToken: null, session }),
      null,
    );
  });
});
