import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { assertIncludes } from './assert-includes';
import {
  buildMockComposite,
  buildMockLoop,
  buildMockLyrics,
  withMockPlaylistItems,
  withMockTags,
} from '../../../test-support/mock-library/mock-library-entities';
import {
  buildMockFolder,
  buildMockLibraryTree,
  buildMockPlaylist,
  buildMockSource,
  buildMockTrackCopy,
  type MockLibrary,
} from '../../../test-support/mock-library/mock-library-fixtures';
import { findItemsTool, MAX_FOUND_ITEMS } from './find-items';
import type { AgentItem } from './library-items';

const alto = withMockTags(
  buildMockSource('Kyrie alto', {
    lyrics: buildMockLyrics('Kyrie eleison'),
    owner: { email: 'dana@example.com', name: 'Dana' },
  }),
  ['Alto', 'Mass'],
);
const tenor = buildMockSource('Kyrie tenor');
const concerts = buildMockFolder('Concerts');
const winter = buildMockFolder('Winter', { parentFolderId: concerts.id });
const loop = buildMockLoop(alto, 'Tricky bars', {
  endMs: 20_500,
  startMs: 12_000,
});
const LIBRARY: MockLibrary = {
  composites: [buildMockComposite('Kyrie mix', [{ source: alto }])],
  fileLinks: [
    buildMockTrackCopy(alto, { folder: winter, visibleName: 'Opening' }),
  ],
  folders: [concerts, winter],
  loops: [loop],
  playlists: [
    withMockPlaylistItems(buildMockPlaylist('Warmups'), [{ source: alto }]),
  ],
  sources: [alto, tenor],
};

const find = (
  input: Record<string, unknown> = {},
  library: MockLibrary = LIBRARY,
) =>
  findItemsTool.prepare(input)({
    library: {
      composites: library.composites ?? [],
      isLoading: false,
      loops: library.loops ?? [],
      playlists: library.playlists,
      sources: library.sources,
      tree: buildMockLibraryTree(library),
    },
    playback: {
      activePlayableItem: null,
      activePlaylistSession: null,
      isPreparing: false,
      playbackState: undefined,
      progress: { position: 0 },
      shaping: { effective: { pitchSemitones: 0, speedMultiplier: 1 } },
    },
  }) as { items: AgentItem[]; more: number; total: number };

const namesOf = ({ items }: { items: AgentItem[] }) =>
  items.map(({ name }) => name);

describe('find_items', () => {
  it('says what each kind of item is, in seconds', () => {
    const { items, more, total } = find();
    const byName = new Map(items.map((item) => [item.name, item]));

    assert.deepEqual([total, more], [5, 0]);
    assertIncludes(byName.get('Kyrie alto'), {
      folders: ['Library / Concerts / Winter'],
      kind: 'track',
      lengthSeconds: 180,
      playsFrom: 'Google Drive',
      tags: alto.tags ?? [],
    });
    assertIncludes(byName.get('Tricky bars'), {
      endSeconds: 20.5,
      kind: 'loop',
      loopOf: 'Kyrie alto',
      startSeconds: 12,
    });
    assertIncludes(byName.get('Warmups'), {
      itemCount: 1,
      kind: 'playlist',
    });
    assertIncludes(byName.get('Kyrie mix'), {
      kind: 'composite',
      stemCount: 1,
    });
  });

  it('finds by part of a name, also the name a copy has in Files', () => {
    assert.deepEqual(namesOf(find({ name: 'KYRIE' })), [
      'Kyrie alto',
      'Kyrie tenor',
      'Kyrie mix',
    ]);
    assert.deepEqual(namesOf(find({ name: 'opening' })), ['Kyrie alto']);
    assert.deepEqual(find({ name: 'Gloria' }).total, 0);
  });

  it('narrows by kind, tag and folder together', () => {
    assert.deepEqual(namesOf(find({ kind: 'loop' })), ['Tricky bars']);
    assert.deepEqual(namesOf(find({ tag: 'alto' })), ['Kyrie alto']);
    assert.deepEqual(namesOf(find({ folder: 'winter' })), ['Kyrie alto']);
    assert.deepEqual(namesOf(find({ folder: 'Concerts' })), ['Kyrie alto']);
    assert.deepEqual(namesOf(find({ folder: 'Concerts / Winter' })), [
      'Kyrie alto',
    ]);
    assert.equal(find({ folder: 'Winter', kind: 'playlist' }).total, 0);
  });

  it('gives at most 50 at a time and says how many more there are', () => {
    const sources = Array.from({ length: 200 }, (_, index) =>
      withMockTags(buildMockSource(`Song ${index}`), ['alto']),
    );
    const library = { playlists: [], sources };
    const first = find({ tag: 'alto' }, library);
    const last = find({ skip: 180, tag: 'alto' }, library);

    assert.deepEqual(
      [first.items.length, first.total, first.more],
      [MAX_FOUND_ITEMS, 200, 150],
    );
    assert.deepEqual([last.items.length, last.more], [20, 0]);
  });

  it('names the tags and folders there are when one is unknown', () => {
    assert.throws(() => find({ tag: 'bass' }), /No tag .*"bass".*alto; mass/i);
    assert.throws(
      () => find({ folder: 'Summer' }),
      /No folder .*"Summer".*Library \/ Concerts/,
    );
  });

  it('refuses input it cannot use before anything is asked', () => {
    assert.throws(() => findItemsTool.prepare({ kind: 'song' }), /"kind"/);
    assert.throws(() => findItemsTool.prepare({ name: 3 }), /"name"/);
    assert.throws(() => findItemsTool.prepare({ skip: -1 }), /"skip"/);
  });

  it('gives no Drive ids, email addresses or lyrics', () => {
    const text = JSON.stringify(find());

    for (const kept of [
      alto.driveFileId,
      alto.id,
      loop.id,
      'dana@example.com',
      'eleison',
    ]) {
      assert.ok(!text.includes(kept), `found "${kept}" in the answer`);
    }
  });

  it('gives an item the same ref every time', () => {
    const refOf = (input: Record<string, unknown>) => find(input).items[0]?.ref;

    assert.ok(refOf({ name: 'tenor' }));
    assert.equal(refOf({ name: 'tenor' }), refOf({ name: 'Kyrie tenor' }));
    assert.notEqual(refOf({ name: 'tenor' }), refOf({ name: 'alto' }));
  });
});
