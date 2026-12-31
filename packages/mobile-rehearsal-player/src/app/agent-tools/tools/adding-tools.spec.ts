import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createTrackPlayableItem,
  withCompositeOwnerSources,
  type TrackMarker,
} from '@org/audio-library-models';

import {
  buildMockComposite,
  buildMockLoop,
  buildMockMarker,
  withMockPlaylistItems,
} from '../../../test-support/mock-library/mock-library-entities';
import {
  buildMockPlaylist,
  buildMockSource,
} from '../../../test-support/mock-library/mock-library-fixtures';
import { addMarkersTool } from './add-markers';
import { addToPlaylistTool } from './add-to-playlist';
import { createTestApp } from './agent-context-fixture';
import type { AgentLibrary, AgentPlayback } from './agent-tool-context';
import { assertIncludes } from './assert-includes';
import { createLoopTool } from './create-loop';
import { createPlaylistTool } from './create-playlist';

const alto = buildMockSource('Alto', { durationMs: 60_000 });
const unknown = buildMockSource('Never played', { durationMs: undefined });
const mix = buildMockComposite('Mix', [{ source: alto }]);
const bars = buildMockLoop(alto, 'Bars', { endMs: 9000, startMs: 5000 });
const warmups = withMockPlaylistItems(buildMockPlaylist('Warmups'), [
  { source: alto },
]);
const sources = [alto, unknown];

const setUp = ({
  library = {},
  markers = [],
  playback = {},
}: {
  library?: Partial<AgentLibrary>;
  markers?: TrackMarker[];
  playback?: Partial<AgentPlayback>;
} = {}) => {
  let saved = markers;
  const app = createTestApp((update) => ({
    library: {
      addMarker: async (_, { name = 'Marker 1', positionMs }) => {
        const marker = buildMockMarker(name, positionMs);

        saved = [...saved, marker];
        return { marker, status: 'ok' };
      },
      composites: [mix],
      createPlaylist: async (playlist) => {
        update.library({
          playlists: [...app.read().library.playlists, playlist],
        });
        return playlist;
      },
      loops: [bars],
      markersFor: () => saved,
      ownerSources: withCompositeOwnerSources(sources, [mix]),
      playlists: [warmups],
      saveLoop: async (loop) => {
        update.library({ loops: [...app.read().library.loops, loop] });
        return true;
      },
      sources,
      updatePlaylist: async (playlist) => {
        update.library({ playlists: [playlist] });
        return playlist;
      },
      ...library,
    },
    playback,
  }));

  return app;
};

describe('create_loop', () => {
  const input = {
    endSeconds: 20.5,
    item: 'Alto',
    name: 'Tricky',
    startSeconds: 12,
  };

  it('saves a loop, and answers with its ref', async () => {
    const app = setUp();
    const { created } = (await app.run(createLoopTool, input)) as {
      created: Record<string, unknown>;
    };

    assertIncludes(created, {
      endSeconds: 20.5,
      kind: 'loop',
      loopOf: 'Alto',
      name: 'Tricky',
      startSeconds: 12,
    });
    assertIncludes(
      await app
        .run(createPlaylistTool, {
          items: [created.ref],
          name: 'Hard parts',
        })
        .then((answer) => (answer as { created: object }).created),
      { itemCount: 1, kind: 'playlist' },
    );
  });

  it('keeps the owner of a loop on a composite', async () => {
    const app = setUp();

    await app.run(createLoopTool, { ...input, item: 'Mix' });
    assertIncludes(app.read().library.loops.at(-1), {
      ownerKind: 'composite',
      sourceId: mix.id,
    });
  });

  it('refuses times that make no loop, and one that is there', async () => {
    assert.throws(
      () => createLoopTool.prepare({ ...input, endSeconds: 12 }),
      /must be after/,
    );
    assert.throws(
      () => createLoopTool.prepare({ ...input, startSeconds: '1:20' }),
      /time in seconds/,
    );
    await assert.rejects(
      setUp().run(createLoopTool, { ...input, endSeconds: 61 }),
      /only 60 seconds long/,
    );
    await assert.rejects(
      setUp().run(createLoopTool, {
        endSeconds: 9,
        item: 'Alto',
        name: 'bars',
        startSeconds: 5,
      }),
      /already has this loop: loop-/,
    );
  });

  it('reads a length the library does not have, without playing', async () => {
    const wanted = { ...input, item: 'Never played' };
    const measured: string[] = [];
    const library: Partial<AgentLibrary> = {
      measureDuration: async ({ name }) => {
        measured.push(name);
        return 30_000;
      },
    };

    await assert.rejects(
      setUp({ library }).run(createLoopTool, { ...wanted, endSeconds: 31 }),
      /only 30 seconds long/,
    );

    const app = setUp({ library });

    await app.run(createLoopTool, wanted);
    assert.equal(app.read().library.loops.length, 2);
    assert.deepEqual(measured, ['Never played', 'Never played']);
  });

  it('measures the tracks of a composite, for its own length', async () => {
    const both = buildMockComposite('Both', [
      { source: alto },
      { offsetMs: 10_000, source: unknown },
    ]);
    const library: Partial<AgentLibrary> = {
      composites: [both],
      measureDuration: async () => 80_000,
      ownerSources: withCompositeOwnerSources(sources, [both]),
    };
    const loop = { ...input, item: 'Both' };

    await setUp({ library }).run(createLoopTool, { ...loop, endSeconds: 89 });
    await assert.rejects(
      setUp({ library }).run(createLoopTool, { ...loop, endSeconds: 91 }),
      /only 90 seconds long/,
    );
  });

  it('uses the length of what is loaded', async () => {
    const app = setUp({
      library: {
        measureDuration: () => assert.fail('measured what is loaded'),
      },
      playback: {
        activePlayableItem: createTrackPlayableItem({
          ...unknown,
          durationMs: 30_000,
        }),
      },
    });

    await app.run(createLoopTool, { ...input, item: 'Never played' });
    assert.equal(app.read().library.loops.length, 2);
  });

  it('saves the loop anyway when no length can be read, and says so', async () => {
    const app = setUp();
    const answer = await app.run(createLoopTool, {
      ...input,
      item: 'Never played',
    });

    assert.match((answer as { note: string }).note, /were not checked/);
    assert.equal(app.read().library.loops.length, 2);
  });

  it('says when it could not be saved', async () => {
    await assert.rejects(
      setUp({ library: { saveLoop: async () => false } }).run(
        createLoopTool,
        input,
      ),
      /could not save/,
    );
  });
});

describe('add_markers', () => {
  it('adds each marker, named or not', async () => {
    assertIncludes(
      await setUp().run(addMarkersTool, {
        item: 'Alto',
        markers: [{ atSeconds: 12.5, name: 'A' }, { atSeconds: 30 }],
      }),
      {
        added: [
          { atSeconds: 12.5, name: 'A' },
          { atSeconds: 30, name: 'Marker 1' },
        ],
      },
    );
  });

  it('adds none when one of them is wrong', async () => {
    const app = setUp();

    await assert.rejects(
      app.run(addMarkersTool, {
        item: 'Alto',
        markers: [{ atSeconds: 1 }, { atSeconds: 61 }],
      }),
      /only 60 seconds long/,
    );
    assert.equal(app.read().library.markersFor(alto).length, 0);
    assert.throws(
      () => addMarkersTool.prepare({ item: 'Alto', markers: [12] }),
      /must have "atSeconds"/,
    );
    assert.throws(
      () =>
        addMarkersTool.prepare({
          item: 'Alto',
          markers: [{ atSeconds: 1, name: 'x'.repeat(61) }],
        }),
      /longer than 60/,
    );
  });

  it('stops at the most a track can have', async () => {
    const markers = Array.from({ length: 199 }, (_, index) =>
      buildMockMarker(`M${index}`, index),
    );

    await assert.rejects(
      setUp({ markers }).run(addMarkersTool, {
        item: 'Alto',
        markers: [{ atSeconds: 1 }, { atSeconds: 2 }],
      }),
      /has 199 markers, and 200 is the most/,
    );
  });
});

describe('create_playlist and add_to_playlist', () => {
  it('saves tracks, loops and composites in the order given', async () => {
    const app = setUp();

    await app.run(createPlaylistTool, {
      items: ['Mix', 'Bars', 'Alto'],
      name: 'Concert',
    });
    assert.deepEqual(
      app
        .read()
        .library.playlists.at(-1)
        ?.items.map(({ kind }) => kind),
      ['composite', 'loop', 'track'],
    );
  });

  it('adds to the end of a playlist', async () => {
    const app = setUp();

    assertIncludes(
      await app.run(addToPlaylistTool, {
        items: ['Bars'],
        playlist: 'Warmups',
      }),
      { addedCount: 1 },
    );
    assert.deepEqual(
      app.read().library.playlists[0]?.items.map(({ title }) => title),
      ['Alto', 'Bars'],
    );
  });

  it('changes nothing when an entry is wrong or the name is taken', async () => {
    const app = setUp();

    await assert.rejects(
      app.run(createPlaylistTool, { items: ['Alto'], name: 'warmups' }),
      /already a playlist called "Warmups": playlist-/,
    );
    await assert.rejects(
      app.run(addToPlaylistTool, {
        items: ['Bars', 'Gloria'],
        playlist: 'Warmups',
      }),
      /called "Gloria"/,
    );
    await assert.rejects(
      app.run(addToPlaylistTool, { items: ['Warmups'], playlist: 'Warmups' }),
      /takes only tracks, loops, composites/,
    );
    assert.deepEqual(app.read().library.playlists, [warmups]);
  });
});
