import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { createLibraryBundleFixture } from './library-bundle-fixtures.ts';
import type {
  LibraryBundle,
  LibraryBundleParseResult,
} from './library-bundle.ts';
import { parseLibraryBundle } from './library-bundle-parser.ts';

const CREATED_AT = '2026-11-09T10:00:00.000Z';

const expectOk = (result: LibraryBundleParseResult) => {
  assert.equal(result.status, 'ok');

  return result as Extract<LibraryBundleParseResult, { status: 'ok' }>;
};

/** The fixture plus a loop owned by its composite and a playlist entry that plays it. */
const withCompositeLoop = (compositeId = 'b-comp-1'): LibraryBundle => {
  const bundle = createLibraryBundleFixture();

  return {
    ...bundle,
    loops: [
      ...bundle.loops,
      {
        id: 'b-loop-2',
        name: 'Opening',
        sourceId: compositeId,
        sourceName: 'Messiah mix',
        ownerKind: 'composite',
        startMs: 1000,
        endMs: 4000,
        createdAt: CREATED_AT,
        updatedAt: CREATED_AT,
      },
    ],
    playlists: bundle.playlists.map((playlist) => ({
      ...playlist,
      items: [
        ...playlist.items,
        {
          id: 'b-ent-4',
          sortIndex: 3,
          kind: 'loop',
          sourceId: compositeId,
          loopId: 'b-loop-2',
          title: 'Opening',
          createdAt: CREATED_AT,
        },
      ],
    })),
  };
};

describe('parseLibraryBundle with composite loops', () => {
  it("keeps a composite's loop and the playlist entry that plays it", () => {
    const bundle = withCompositeLoop();
    const result = expectOk(parseLibraryBundle(JSON.stringify(bundle)));

    assert.equal(result.droppedTotal, 0);
    assert.deepEqual(result.bundle.loops, bundle.loops);
    assert.deepEqual(
      result.bundle.playlists[0]?.items.map((item) => item.id),
      ['b-ent-1', 'b-ent-2', 'b-ent-3', 'b-ent-4'],
    );
  });

  it('drops, counting, a composite loop whose composite is not in the bundle', () => {
    const result = expectOk(
      parseLibraryBundle(JSON.stringify(withCompositeLoop('b-comp-missing'))),
    );

    assert.deepEqual(
      result.bundle.loops.map((loop) => loop.id),
      ['b-loop-1'],
    );
    assert.equal(result.dropped.loops, 1);
    assert.equal(result.dropped.playlistEntries, 1);
  });

  it('does not take a loop without the owner kind for a composite one', () => {
    const bundle = withCompositeLoop();
    const raw = JSON.parse(JSON.stringify(bundle));

    delete raw.loops[1].ownerKind;

    const result = expectOk(parseLibraryBundle(JSON.stringify(raw)));

    assert.deepEqual(
      result.bundle.loops.map((loop) => loop.id),
      ['b-loop-1'],
    );
  });
});
