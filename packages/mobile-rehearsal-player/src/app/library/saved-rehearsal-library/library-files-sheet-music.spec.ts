import type {
  LibrarySheetMusic,
  RehearsalLibraryFileLinkNode,
  RehearsalLibraryFileTree,
} from '@org/audio-library-models';
import {
  AsyncStoragePracticeRepository,
  updateStoredSheetMusic,
} from '@org/audio-library-runtime';
import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import { expandSelectionForPlayback } from '../selection/playback-expansion';
import { getSavedSheetMusicStore } from '../sheet-music/saved/saved-sheet-music-store-instance';
import {
  planBulkDeleteFromFolder,
  planBulkRemoveFromLibrary,
} from './files-bulk-node-plans';
import {
  createFilesPlaybackExpansionContext,
  toFilesBulkSelectionItem,
  toFilesSelectionEntry,
  toFilesTagTargets,
} from './files-selection';
import { buildLibraryFilesExplorerState } from './library-files-model';
import {
  AVAILABLE_SOURCE,
  LIBRARY_ROOT_FOLDER,
} from './library-files-model-test-fixtures';
import { createLibraryFilesOperations } from './library-files-operations';
import { LOCAL_REHEARSAL_LIBRARY_OWNER_ID as OWNER } from '../storage/local-library-storage';
import {
  installMemoryAsyncStorage,
  restoreAsyncStorage,
} from './saved-rehearsal-library-hook-harness';

const ROOT = 'folder:library-root';
const AT = '2027-01-01T10:00:00.000Z';

const saved: LibrarySheetMusic = {
  id: 'sm-1',
  source: {
    id: 'sm-1',
    label: 'Kyrie',
    location: { kind: 'drive', fileId: 'score-1', name: 'Kyrie.musicxml' },
    format: 'musicxml',
    addedAt: AT,
  },
  createdAt: AT,
};
const link: RehearsalLibraryFileLinkNode = {
  entityId: saved.id,
  entityKind: 'sheet-music',
  id: 'file-link:sheet-music:sm-1',
  parentFolderId: ROOT,
};
const trackLink: RehearsalLibraryFileLinkNode = {
  entityId: AVAILABLE_SOURCE.id,
  entityKind: 'track',
  id: 'file-link:track:1',
  parentFolderId: ROOT,
};
const folder = {
  createdAt: AT,
  id: 'folder-concert',
  name: 'Concert',
  parentFolderId: ROOT,
};

const treeOf = (
  fileLinks: RehearsalLibraryFileLinkNode[],
  folders = [LIBRARY_ROOT_FOLDER],
): RehearsalLibraryFileTree => ({
  fileLinks,
  folders,
  rootFolderId: ROOT,
  version: 1,
});

const buildState = (
  searchOptions?: Partial<
    NonNullable<
      Parameters<typeof buildLibraryFilesExplorerState>[0]['searchOptions']
    >
  >,
  tree = treeOf([link, trackLink]),
) =>
  buildLibraryFilesExplorerState({
    currentFolderId: ROOT,
    savedLoops: [],
    savedPlaylists: [],
    savedSheetMusic: [saved],
    savedSources: [AVAILABLE_SOURCE],
    searchOptions: {
      activeSearchQuery: null,
      entityFilter: 'all',
      searchScope: 'all-files',
      selectedTagFilters: [],
      tagFilterMatchMode: 'all',
      ...searchOptions,
    },
    tree,
  });

const kinds = (state: ReturnType<typeof buildState>) =>
  state.rows.map((row) => row.kind).sort();

describe('saved sheet music in Files', () => {
  it('lists a score by its label and format', () => {
    const row = buildState().rows.find(({ kind }) => kind === 'sheet-music');

    assert.equal(row?.label, 'Kyrie');
    assert.equal(row?.supportingLabel, 'Sheet music · MusicXML');
  });

  it('counts scores in a folder row', () => {
    const inFolder = { ...link, parentFolderId: folder.id };
    const [row] = buildState(
      {},
      treeOf([inFolder], [LIBRARY_ROOT_FOLDER, folder]),
    ).rows;

    assert.equal(row?.supportingLabel, '1 sheet music file');
  });

  it('follows the type filter, a tag filter and the search text', () => {
    assert.deepEqual(kinds(buildState({ entityFilter: 'sheet-music' })), [
      'sheet-music',
    ]);
    assert.deepEqual(kinds(buildState({ entityFilter: 'tracks' })), ['track']);
    assert.deepEqual(kinds(buildState({ selectedTagFilters: ['alto'] })), []);
    assert.deepEqual(kinds(buildState({ activeSearchQuery: 'kyr' })), [
      'sheet-music',
    ]);
    assert.deepEqual(kinds(buildState({ activeSearchQuery: 'gloria' })), []);
  });

  it('keeps a folder that holds one under the Sheet music filter', () => {
    const inFolder = { ...link, parentFolderId: folder.id };
    const tree = treeOf([inFolder], [LIBRARY_ROOT_FOLDER, folder]);

    assert.deepEqual(kinds(buildState({ entityFilter: 'sheet-music' }, tree)), [
      'folder',
    ]);
    assert.deepEqual(
      kinds(buildState({ entityFilter: 'playlists' }, tree)),
      [],
    );
  });
});

describe('saved sheet music in a Files selection', () => {
  const items = buildState().rows.map((row) => toFilesSelectionEntry(row).item);

  it('adds nothing to what a selection or a folder plays', () => {
    const tree = treeOf(
      [
        { ...link, parentFolderId: folder.id },
        { ...trackLink, parentFolderId: folder.id },
      ],
      [LIBRARY_ROOT_FOLDER, folder],
    );
    const context = createFilesPlaybackExpansionContext({
      savedLoops: [],
      savedPlaylists: [],
      savedSheetMusic: [saved],
      savedSources: [AVAILABLE_SOURCE],
      tree,
    });
    const expected = [{ entityId: AVAILABLE_SOURCE.id, kind: 'track' }];

    assert.deepEqual(
      expandSelectionForPlayback(items.map(toFilesBulkSelectionItem), context)
        .refs,
      expected,
    );
    assert.deepEqual(
      expandSelectionForPlayback(
        [{ folderId: folder.id, key: folder.id, kind: 'folder' }],
        context,
      ).refs,
      expected,
    );
  });

  it('is removed with the selection and left out of a tag change', () => {
    assert.deepEqual(planBulkRemoveFromLibrary(items).sheetMusicIds, ['sm-1']);
    assert.equal(
      planBulkDeleteFromFolder(items, treeOf([link, trackLink])).lastLinkCount,
      2,
    );
    assert.deepEqual(toFilesTagTargets(items), [
      { id: AVAILABLE_SOURCE.id, kind: 'track' },
    ]);
  });
});

describe('renaming saved sheet music in Files', () => {
  const store = getSavedSheetMusicStore();
  const repository = new AsyncStoragePracticeRepository();
  const secondLink = {
    ...link,
    id: 'file-link:second',
    parentFolderId: folder.id,
  };

  beforeEach(async () => {
    installMemoryAsyncStorage();
    await updateStoredSheetMusic(OWNER, () => [saved]);
    await repository.saveSource(OWNER, AVAILABLE_SOURCE);
    await repository.saveLibraryNodes(OWNER, {
      fileLinks: [link, secondLink],
      folders: [folder, { ...folder, id: 'folder-gloria', name: 'Gloria' }],
    });
  });

  afterEach(restoreAsyncStorage);

  const rename = async (name: string, fileLink = link) => {
    const result = await createLibraryFilesOperations({
      explorer: null,
      options: {
        refreshSavedLoops: async () => undefined,
        refreshSavedPlaylists: async () => undefined,
        refreshSavedSources: async () => undefined,
        savedLoops: [],
        savedPlaylists: [],
        savedSources: [],
      },
      practiceRepository: repository,
      setCurrentFolderId: () => undefined,
      setIssue: () => undefined,
      setTree: () => undefined,
      tree: await repository.listLibraryFileTree(OWNER),
    }).renameFileLink({ fileLink, name });
    const { fileLinks } = await repository.listLibraryFileTree(OWNER);

    return {
      label: store.getSnapshot()[0]?.source.label,
      result,
      visibleNames: [link, secondLink].map(
        ({ id }) => fileLinks.find((entry) => entry.id === id)?.visibleName,
      ),
    };
  };

  it('renames the record, so every view shows the new name', async () => {
    const { label, result, visibleNames } = await rename(' Sanctus ', {
      ...link,
      visibleName: 'Kyrie (sheet music)',
    });

    assert.equal(result.didComplete, true);
    assert.equal(label, 'Sanctus');
    assert.deepEqual(visibleNames, [undefined, undefined]);
  });

  it('leaves the record alone when the folder has that name', async () => {
    await store.refresh();
    const { label, result } = await rename('Gloria');

    assert.equal(result.didComplete, false);
    assert.equal(
      result.issue?.recovery?.kind === 'use-suggested-name' &&
        result.issue.recovery.suggestedName,
      'Gloria Copy',
    );
    assert.equal(label, 'Kyrie');
  });

  it('gives a link elsewhere its own name when that folder has the new one', async () => {
    const { label, result, visibleNames } = await rename('Gloria', secondLink);

    assert.equal(result.didComplete, true);
    assert.equal(label, 'Gloria');
    assert.deepEqual(visibleNames, ['Gloria (sheet music)', undefined]);
  });

  it('checks and reports the name the record keeps', async () => {
    await store.refresh();
    assert.equal((await rename('Glo\tria')).result.name, 'Glo ria');

    const long = 'Gloria '.repeat(20);
    const { label, result } = await rename(long);

    assert.equal(result.name, label);
    assert.ok((label?.length ?? 0) < long.length);
    assert.equal((await rename('  ')).result.didComplete, false);
  });
});
