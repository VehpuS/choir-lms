import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseLibraryBundle,
  type DriveAudioSource,
  type LibraryBundle,
} from '@org/audio-library-models';

import { buildLibraryBundle } from './library-bundle-builder.ts';
import {
  planLibraryBundleImport,
  type LibraryBundleImportOptions,
} from './library-bundle-import-plan.ts';
import { AT, input, ROOT, SOPRANO } from './library-bundle-test-fixtures.ts';

const IMPORTED_AT = '2026-12-01T09:00:00.000Z';

const stateWith = (
  sources: DriveAudioSource[],
): LibraryBundleImportOptions['state'] => ({
  entityCollections: {
    sources,
    loops: [],
    playlists: [],
    composites: [],
    sheetMusic: [],
  },
  tree: {
    version: 1,
    rootFolderId: ROOT,
    folders: [
      { id: ROOT, name: 'Library', parentFolderId: null, createdAt: AT },
    ],
    fileLinks: [],
  },
});

/** A library as a parsed bundle, as an importer would receive it. */
const bundleOf = (library = input()): LibraryBundle => {
  const { bundle } = buildLibraryBundle({
    input: library,
    scope: { kind: 'library' },
    author: { name: 'Dana Director' },
    createdAt: AT,
  });
  const parsed = parseLibraryBundle(JSON.stringify(bundle));

  assert.equal(parsed.status, 'ok');

  return (parsed as { bundle: LibraryBundle }).bundle;
};

const plan = (
  bundle: LibraryBundle,
  state: LibraryBundleImportOptions['state'] = stateWith([]),
) =>
  planLibraryBundleImport({
    bundle,
    bundleName: 'choir-lms-backup.json',
    destinationFolderId: ROOT,
    importId: 'imp1',
    importedAt: IMPORTED_AT,
    ownerId: 'local-device-user',
    state,
  });

describe('intros in a library bundle import', () => {
  it('carries intros on tracks and loops into the new library', () => {
    const intro = {
      leadIn: { kind: 'silent' as const, seconds: 2 },
      trimStartMs: 1400,
    };
    const library = input();
    const withIntro = {
      ...library,
      sources: library.sources.map((source) =>
        source.id === SOPRANO.id ? { ...source, intro } : source,
      ),
      loops: library.loops.map((loop) =>
        loop.name === 'Entrance'
          ? { ...loop, intro: { leadIn: intro.leadIn } }
          : loop,
      ),
    };
    const imported = plan(bundleOf(withIntro));
    const soprano = imported.newSources.find((s) => s.name === 'Soprano');
    const entrance = imported.loops.find((l) => l.name === 'Entrance');

    assert.deepEqual(soprano?.intro, intro);
    assert.deepEqual(entrance?.intro, { leadIn: intro.leadIn });
  });

  it('fills an intro only where the track has none', () => {
    const theirs = { leadIn: { kind: 'silent' as const, seconds: 2 } };
    const mine = { leadIn: { kind: 'silent' as const, seconds: 5 } };
    const bundle = bundleOf();

    bundle.sources[0].intro = theirs;

    const [filled] = plan(bundle, stateWith([SOPRANO])).updatedSources;
    const kept = plan(
      bundle,
      stateWith([{ ...SOPRANO, intro: mine }]),
    ).updatedSources;

    assert.deepEqual(filled.intro, theirs);
    assert.deepEqual(kept, []);
  });
});
