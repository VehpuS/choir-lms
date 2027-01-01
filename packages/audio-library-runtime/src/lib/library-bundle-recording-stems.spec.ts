import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  parseLibraryBundle,
  type LibraryBundle,
  type Recording,
} from '@org/audio-library-models';

import { buildLibraryBundle } from './library-bundle-builder.ts';
import { planLibraryBundleImport } from './library-bundle-import-plan.ts';
import { AT, AUTHOR, input, SOPRANO } from './library-bundle-test-fixtures.ts';

const RECORDING_ID = 'rec-a';
const recording: Recording = {
  id: RECORDING_ID,
  name: 'Take 1',
  createdAt: AT,
  durationMs: 10_000,
  sampleRate: 44_100,
  sizeBytes: 1_000,
  appliedLatencyMs: 0,
  nudgeMs: 0,
  source: { driveFileId: 'd-sop', name: 'Soprano' },
  lineage: {
    track: { id: SOPRANO.id, driveFileId: 'd-sop', name: 'Soprano' },
  },
  shaping: { rate: 1, pitchSemitones: 0 },
  balance: 50,
  engineVersion: 1,
  markers: [],
  timeline: [],
};

const withRecordingStem = () => {
  const library = input();
  const [first, ...rest] = library.composites;

  return {
    ...library,
    composites: [
      {
        ...first,
        stems: [
          ...first.stems,
          {
            id: 'device-stem-take',
            trackId: SOPRANO.id,
            recording: { id: RECORDING_ID, durationMs: 10_000 },
            name: 'Part 1 (Take 1)',
            offsetMs: 4000,
            mine: false,
          },
        ],
      },
      ...rest,
    ],
  };
};

const build = (selected: string[]) =>
  buildLibraryBundle({
    input: withRecordingStem(),
    scope: { kind: 'library' },
    author: AUTHOR,
    createdAt: AT,
    recordings: [recording],
    selectedRecordingIds: new Set(selected),
  });

const takeStem = (bundle: LibraryBundle) =>
  bundle.composites[0]?.stems.find((stem) => stem.recording);

describe('composite stems that play a recording', () => {
  it('are written with the bundle id of the included recording', () => {
    const { bundle } = build([RECORDING_ID]);

    assert.equal(takeStem(bundle)?.recording?.id, 'r1');
    assert.equal(bundle.composites[0]?.stems.length, 3);
    assert.equal(JSON.stringify(bundle).includes(RECORDING_ID), false);
  });

  it('are left out, never played as their track, when the recording is not included', () => {
    const { bundle } = build([]);

    assert.equal(takeStem(bundle), undefined);
    assert.equal(bundle.composites[0]?.stems.length, 2);
  });

  it('are dropped when the bundle lacks the recording they name', () => {
    const { bundle } = build([RECORDING_ID]);
    const parsed = parseLibraryBundle(
      JSON.stringify({ ...bundle, recordings: [] }),
    );

    assert.equal(parsed.status, 'ok');
    assert.equal(parsed.status === 'ok' && takeStem(parsed.bundle), undefined);
  });

  it('survive the round trip and map to the ids restore gives the recording', () => {
    const parsed = parseLibraryBundle(
      JSON.stringify(build([RECORDING_ID]).bundle),
    );

    assert.equal(parsed.status, 'ok');

    const plan = planLibraryBundleImport({
      bundle: (parsed as { bundle: LibraryBundle }).bundle,
      bundleName: 'b.json',
      destinationFolderId: 'folder:library-root',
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
        tree: {
          version: 1,
          rootFolderId: 'folder:library-root',
          folders: [],
          fileLinks: [],
        },
      },
    });
    const stem = plan.composites[0]?.stems.find((entry) => entry.recording);

    assert.equal(stem?.recording?.id, plan.idMaps.recordings.r1);
    assert.equal(stem?.recording?.durationMs, 10_000);
    assert.equal(stem?.offsetMs, 4000);
  });
});
