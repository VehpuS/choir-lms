import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  createYouTubeSource,
  parseLibraryBundle,
  type DriveAudioSource,
  type LibraryBundle,
} from '@org/audio-library-models';

import { buildLibraryBundle } from './library-bundle-builder.ts';
import {
  planLibraryBundleImport,
  type LibraryBundleImportOptions,
} from './library-bundle-import-plan.ts';
import { AT, input, link, ROOT } from './library-bundle-test-fixtures.ts';

const VIDEO_ID = 'dQw4w9WgXcQ';
const ORIGINAL = createYouTubeSource({
  videoId: VIDEO_ID,
  name: 'Original recording',
  durationMs: 212000,
  createdAt: AT,
});

const bundleWithVideo = (): LibraryBundle => {
  const base = input();
  const { bundle } = buildLibraryBundle({
    input: {
      ...base,
      sources: [...base.sources, ORIGINAL],
      tree: {
        ...base.tree,
        fileLinks: [
          ...base.tree.fileLinks,
          link('link-yt', ROOT, 'track', ORIGINAL.id),
        ],
      },
    },
    scope: { kind: 'library' },
    author: { name: 'Dana Director' },
    createdAt: AT,
  });
  const parsed = parseLibraryBundle(JSON.stringify(bundle));

  assert.equal(parsed.status, 'ok');

  return (parsed as { bundle: LibraryBundle }).bundle;
};

const state = (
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

const plan = (sources: DriveAudioSource[]) =>
  planLibraryBundleImport({
    bundle: bundleWithVideo(),
    bundleName: 'choir-lms-backup.json',
    destinationFolderId: ROOT,
    importId: 'imp1',
    importedAt: '2026-12-18T09:00:00.000Z',
    ownerId: 'local-device-user',
    state: state(sources),
  });

describe('YouTube tracks in a bundle', () => {
  it('keeps the video through export and parsing', () => {
    const bundled = bundleWithVideo().sources.find(
      (source) => source.youtubeVideoId,
    );

    assert.equal(bundled?.youtubeVideoId, VIDEO_ID);
    assert.equal(bundled?.driveFileId, '');
    assert.equal(bundled?.name, 'Original recording');
  });

  it('imports the video as a YouTube track', () => {
    const imported = plan([]).newSources.find(
      (source) => source.youtubeVideoId === VIDEO_ID,
    );

    assert.equal(imported?.id, `youtube:${VIDEO_ID}`);
    assert.equal(imported?.mimeType, ORIGINAL.mimeType);
    assert.equal(imported?.driveFileId, '');
  });

  it('reuses the track a library already has for the same video', () => {
    const result = plan([ORIGINAL]);

    assert.equal(
      result.newSources.some((source) => source.youtubeVideoId === VIDEO_ID),
      false,
    );
    assert.equal(result.summary.reusedTracks, 1);
  });
});
