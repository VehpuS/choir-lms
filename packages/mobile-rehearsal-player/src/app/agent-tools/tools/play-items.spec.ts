import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createTrackPlayableItem,
  type PlayableItem,
} from '@org/audio-library-models';

import { withMockPlaylistItems } from '../../../test-support/mock-library/mock-library-entities';
import {
  buildMockPlaylist,
  buildMockSource,
} from '../../../test-support/mock-library/mock-library-fixtures';
import { PLAY_BLOCKED_TITLE } from '../../library/playback/utils/saved-track-play-blocked';
import { createTransientPlaybackSessionFromItems } from '../../library/playlists/utils/transient-queue-session';
import { createTestApp } from './agent-context-fixture';
import type { AgentPlayback } from './agent-tool-context';
import { assertIncludes } from './assert-includes';
import { playItemsTool } from './play-items';

const alto = buildMockSource('Alto');
const tenor = buildMockSource('Tenor');
const gone = buildMockSource('Gone', {
  availability: { message: 'Removed from Drive', status: 'unavailable' },
} as Parameters<typeof buildMockSource>[1]);
const warmups = withMockPlaylistItems(buildMockPlaylist('Warmups'), [
  { source: tenor },
  { source: gone },
]);

const setUp = (
  playback: Partial<AgentPlayback> = {},
  issue: AgentPlayback['issue'] = null,
) => {
  const calls: unknown[] = [];
  const app = createTestApp((update) => {
    const start = async (
      call: unknown,
      item: PlayableItem,
      session: AgentPlayback['activePlaylistSession'],
    ) => {
      calls.push(call);
      update.playback(
        issue
          ? { activePlayableItem: item, issue }
          : {
              activePlayableItem: item,
              activePlaylistSession: session,
              playbackState: 'playing',
            },
      );
    };
    const startQueue = (call: unknown, items: PlayableItem[]) =>
      start(
        call,
        items[0],
        createTransientPlaybackSessionFromItems({ items, repeatMode: 'off' }),
      );
    const queue = (where: string) => (items: readonly PlayableItem[]) => {
      calls.push([where, items.map(({ title }) => title)]);
      update.playback({
        activePlaylistSession: createTransientPlaybackSessionFromItems({
          items: [createTrackPlayableItem(alto), ...items],
          repeatMode: 'off',
        }),
      });
    };

    return {
      library: { playlists: [warmups], sources: [alto, tenor, gone] },
      playback: {
        playPlayableItem: (item) => start(['one', item.title], item, null),
        queuePlayableItemsNext: queue('next'),
        queuePlayableItemsUpNext: queue('last'),
        toggleItemQueuePlayback: (items) =>
          startQueue(['queue', items.map(({ title }) => title)], items),
        togglePlaylistPlayback: ({ playlist }) =>
          startQueue(
            ['playlist', playlist.name],
            [createTrackPlayableItem(tenor)],
          ),
        ...playback,
      },
    };
  });

  return { app, calls };
};

const LOADED = {
  activePlayableItem: createTrackPlayableItem(alto),
  playbackState: 'playing',
} satisfies Partial<AgentPlayback>;

describe('play_items', () => {
  it('plays one item as its own Play does', async () => {
    const { app, calls } = setUp();

    assertIncludes(await app.run(playItemsTool, { items: ['Alto'] }), {
      state: 'playing',
    });
    assert.deepEqual(calls, [['one', 'Alto']]);
  });

  it('lets an item that is in its intro go on', async () => {
    const { app, calls } = setUp({
      activePlayableItem: createTrackPlayableItem(alto),
      isIntroPlaying: () => true,
      playbackState: 'paused',
    });

    await app.run(playItemsTool, { items: ['Alto'] });
    assert.deepEqual(calls, []);
  });

  it('plays several as a queue, in the order given', async () => {
    const { app, calls } = setUp();

    await app.run(playItemsTool, { items: ['Tenor', 'Alto'] });
    assert.deepEqual(calls, [['queue', ['Tenor', 'Alto']]]);
  });

  it('plays a playlist as that playlist, and says what it left out', async () => {
    const { app, calls } = setUp();

    assertIncludes(await app.run(playItemsTool, { items: ['Warmups'] }), {
      leftOutCount: 1,
    });
    assert.deepEqual(calls, [['playlist', 'Warmups']]);
  });

  it('queues after what plays, without starting anything', async () => {
    const { app, calls } = setUp(LOADED);
    const next = await app.run(playItemsTool, {
      items: ['Tenor'],
      when: 'next',
    });

    assert.equal((next as { queue: { itemCount: number } }).queue.itemCount, 2);
    await app.run(playItemsTool, { items: ['Warmups'], when: 'last' });
    assert.deepEqual(calls, [
      ['next', ['Tenor']],
      ['last', ['Tenor']],
    ]);
  });

  it('starts nothing when there is no queue or an item cannot play', async () => {
    const { app, calls } = setUp();

    await assert.rejects(
      app.run(playItemsTool, { items: ['Alto'], when: 'next' }),
      /no queue to join/,
    );
    await assert.rejects(
      app.run(playItemsTool, { items: ['Alto', 'Gone'] }),
      /cannot play now.*Gone/,
    );
    assert.deepEqual(calls, []);
  });

  it('asks for one press of Play when the browser blocks the sound', async () => {
    const { app } = setUp({}, { message: '', title: PLAY_BLOCKED_TITLE });

    await assert.rejects(
      app.run(playItemsTool, { items: ['Alto'] }),
      /press “Play” once/,
    );
  });

  it('says that Drive is needed, without the details on screen', async () => {
    const { app } = setUp(LOADED, {
      message: 'File 1a2b3c could not be read.',
      title: 'Google Drive access required',
    });

    await assert.rejects(
      app.run(playItemsTool, { items: ['Tenor'] }),
      ({ message }: Error) =>
        message.includes('Google Drive access required') &&
        !message.includes('1a2b3c'),
    );
  });

  it('refuses a call without items', () => {
    assert.throws(() => playItemsTool.prepare({}), /at least one entry/);
    assert.throws(() => playItemsTool.prepare({ items: [3] }), /must be text/);
  });
});
