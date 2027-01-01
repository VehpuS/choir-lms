import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseLibraryBundle,
  type LibraryBundle,
  type NamedLoop,
} from '@org/audio-library-models';

import {
  buildLibraryBundle,
  type BuildLibraryBundleOptions,
} from './library-bundle-builder.ts';
import { planLibraryBundleImport } from './library-bundle-import-plan.ts';
import {
  AT,
  AUTHOR,
  entry,
  input,
  link,
  ROOT,
} from './library-bundle-test-fixtures.ts';

const COMPOSITE_ID = 'comp-in';
const COMPOSITE_LOOP_ID = 'loop-comp';

const compositeLoop: NamedLoop = {
  id: COMPOSITE_LOOP_ID,
  name: 'Opening',
  sourceId: COMPOSITE_ID,
  sourceName: 'Mix 7',
  ownerKind: 'composite',
  startMs: 2000,
  endMs: 6000,
  ownerId: 'local-device-user',
  createdAt: AT,
  updatedAt: AT,
};

/** The fixture library plus a loop of `comp-in`, filed in a folder and played by the playlist. */
const withCompositeLoop = (folderId: string) => {
  const library = input();

  return {
    ...library,
    loops: [...library.loops, compositeLoop],
    playlists: library.playlists.map((playlist) => ({
      ...playlist,
      items: [
        ...playlist.items,
        entry('e5', 'loop', COMPOSITE_ID, COMPOSITE_LOOP_ID),
      ],
    })),
    tree: {
      ...library.tree,
      fileLinks: [
        ...library.tree.fileLinks,
        link('k11', folderId, 'loop', COMPOSITE_LOOP_ID),
      ],
    },
  };
};

const build = (
  scope: BuildLibraryBundleOptions['scope'],
  folderId = 'folder:messiah',
  options: Partial<BuildLibraryBundleOptions> = {},
) =>
  buildLibraryBundle({
    input: withCompositeLoop(folderId),
    scope,
    author: AUTHOR,
    createdAt: AT,
    ...options,
  });

const restore = (bundle: LibraryBundle) => {
  const parsed = parseLibraryBundle(JSON.stringify(bundle));

  assert.equal(parsed.status, 'ok');

  return planLibraryBundleImport({
    bundle: (parsed as { bundle: LibraryBundle }).bundle,
    bundleName: 'b.json',
    destinationFolderId: ROOT,
    importId: 'imp1',
    importedAt: AT,
    ownerId: 'local-device-user',
    state: {
      entityCollections: {
        sources: [],
        loops: [],
        playlists: [],
        composites: [],
        sheetMusic: [],
      },
      tree: { version: 1, rootFolderId: ROOT, folders: [], fileLinks: [] },
    },
  });
};

describe('library bundles with composite loops', () => {
  it("write a composite's loop against the composite, with its owner kind", () => {
    const { bundle } = build({ kind: 'library' });
    const written = bundle.loops.find((loop) => loop.name === 'Opening');
    const composite = bundle.composites.find((item) => item.stems.length === 2);

    assert.equal(written?.ownerKind, 'composite');
    assert.equal(written?.sourceId, bundle.composites[0]?.id);
    assert.ok(composite);
  });

  it('restore the loop and its playlist entry on the restored composite', () => {
    const plan = restore(build({ kind: 'library' }).bundle);
    const restored = plan.loops.find((loop) => loop.name === 'Opening');
    const restoredComposite = plan.composites.find(
      (composite) => composite.name === 'Mix 7' && composite.stems.length === 2,
    );
    const playlistEntry = plan.playlists[0]?.items.find(
      (item) => item.loopId === restored?.id,
    );

    assert.equal(restored?.ownerKind, 'composite');
    assert.equal(restored?.startMs, 2000);
    assert.equal(restored?.sourceId, restoredComposite?.id);
    assert.equal(playlistEntry?.sourceId, restoredComposite?.id);
  });

  it('keep the loop in a folder bundle that holds its composite', () => {
    const { bundle, leftOutReferenceCount } = build({
      kind: 'folder',
      folderId: 'folder:messiah',
    });

    assert.deepEqual(bundle.loops.map((loop) => loop.name).sort(), [
      'Entrance',
      'Opening',
    ]);
    // Only the fixture's own two outside references (library-bundle-builder spec).
    assert.equal(leftOutReferenceCount, 2);
  });

  it('count the loop as left out when its folder bundle lacks the composite', () => {
    const { bundle, leftOutReferenceCount } = build(
      { kind: 'folder', folderId: 'folder:other' },
      'folder:other',
    );

    assert.equal(
      bundle.loops.some((loop) => loop.name === 'Opening'),
      false,
    );
    assert.ok(leftOutReferenceCount >= 1);
  });

  it('bring the composite in with the loop when outside references are included', () => {
    const { bundle } = build(
      { kind: 'folder', folderId: 'folder:other' },
      'folder:other',
      { includeOutsideReferences: true },
    );
    const written = bundle.loops.find((loop) => loop.name === 'Opening');

    assert.ok(written);
    assert.ok(bundle.composites.some((item) => item.id === written.sourceId));
  });
});
