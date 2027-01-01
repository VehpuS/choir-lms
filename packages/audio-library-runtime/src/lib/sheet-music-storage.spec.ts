import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

import {
  copySheetMusicToLibrary,
  createDriveAudioSource,
  parseLibraryBundle,
  type LibrarySheetMusic,
  type RehearsalLibraryFileLinkNode,
  type SheetMusicSource,
} from '@org/audio-library-models';
import AsyncStorage, {
  type AsyncStorageStatic,
} from '@react-native-async-storage/async-storage';

import { buildLibraryBundle } from './library-bundle-builder.ts';
import { executeLibraryBundleImport } from './library-bundle-import-executor.ts';
import { planLibraryBundleImport } from './library-bundle-import-plan.ts';
import { loadCanonicalCollections } from './practice-repository-storage.ts';
import { REHEARSAL_LIBRARY_ROOT_FOLDER_ID as ROOT } from './rehearsal-library-files.ts';
import { AsyncStoragePracticeRepository } from './rehearsal-playback.js';
import {
  createSheetMusicFileLink,
  listStoredSheetMusic,
  placeSheetMusicInFolder,
  renameSheetMusicInRepository,
  updateStoredSheetMusic,
} from './sheet-music-storage.ts';

// Saved sheet music over the real repository and an in-memory AsyncStorage.

const mutableAsyncStorage = AsyncStorage as unknown as AsyncStorageStatic;
const ORIGINAL = {
  getItem: mutableAsyncStorage.getItem,
  removeItem: mutableAsyncStorage.removeItem,
  setItem: mutableAsyncStorage.setItem,
};
const OWNER_ID = 'user-1';
const STORAGE_KEY = `choirlms:practice:sheet-music:${OWNER_ID}`;
const AT = '2027-01-01T10:00:00.000Z';
const FOLDER = {
  id: 'folder:concert',
  name: 'Spring concert',
  parentFolderId: ROOT,
  createdAt: AT,
};

const kyrieOnTrack: SheetMusicSource = {
  id: 'sheet-music:track',
  label: 'Kyrie',
  location: { kind: 'drive', fileId: 'score-1', name: 'Kyrie.musicxml' },
  format: 'musicxml',
  partSelection: { include: ['Alto'] },
  addedAt: AT,
};
const track = createDriveAudioSource({
  driveFileId: 'd-1',
  name: 'Kyrie alto',
  mimeType: 'audio/mpeg',
  sheetMusic: [kyrieOnTrack],
  createdAt: AT,
  availability: { status: 'available' },
});
const kyrie = copySheetMusicToLibrary(kyrieOnTrack, {
  id: 'sm-1',
  createdAt: AT,
});

let storage: Map<string, string>;
let repository: AsyncStoragePracticeRepository;

beforeEach(async () => {
  storage = new Map();
  mutableAsyncStorage.getItem = async (key) => storage.get(key) ?? null;
  mutableAsyncStorage.removeItem = async (key) => {
    storage.delete(key);
  };
  mutableAsyncStorage.setItem = async (key, value) => {
    storage.set(key, value);
  };
  repository = new AsyncStoragePracticeRepository();
  await repository.saveSource(OWNER_ID, track);
});

afterEach(() => {
  Object.assign(mutableAsyncStorage, ORIGINAL);
});

const save = (saved: LibrarySheetMusic) =>
  updateStoredSheetMusic(OWNER_ID, (current) => [...current, saved]);

const saveInFolder = async () => {
  await save(kyrie);
  await repository.saveLibraryNodes(OWNER_ID, {
    folders: [FOLDER],
    fileLinks: [createSheetMusicFileLink(kyrie, FOLDER.id)],
  });
};

const sheetMusicLinks = async () =>
  (await repository.listLibraryFileTree(OWNER_ID)).fileLinks.filter(
    ({ entityKind }) => entityKind === 'sheet-music',
  );

describe('saved sheet music storage', () => {
  it('drops a broken record and keeps the rest', async () => {
    storage.set(STORAGE_KEY, JSON.stringify([kyrie, { id: 'broken' }]));

    assert.deepEqual(await listStoredSheetMusic(OWNER_ID), [kyrie]);
  });

  it('places a saved score in the root, and in a folder when asked', async () => {
    await save(kyrie);
    assert.deepEqual(
      (await sheetMusicLinks()).map(({ parentFolderId }) => parentFolderId),
      [ROOT],
    );

    await repository.saveLibraryNodes(OWNER_ID, {
      folders: [FOLDER],
      fileLinks: [createSheetMusicFileLink(kyrie, FOLDER.id)],
    });
    assert.deepEqual(
      (await sheetMusicLinks()).map(({ parentFolderId }) => parentFolderId),
      [FOLDER.id],
    );
  });

  it('shows under a name of its own in a folder that has its name already', async () => {
    await repository.saveLibraryNodes(OWNER_ID, {
      folders: [{ ...FOLDER, name: 'Kyrie' }],
    });
    await save(kyrie);
    await placeSheetMusicInFolder(repository, OWNER_ID, kyrie, ROOT);
    assert.deepEqual(
      (await sheetMusicLinks()).map(({ visibleName }) => visibleName),
      ['Kyrie (sheet music)'],
    );

    await placeSheetMusicInFolder(repository, OWNER_ID, kyrie, FOLDER.id);
    const [link] = await sheetMusicLinks();

    assert.equal(link?.parentFolderId, FOLDER.id);
    assert.equal(link?.visibleName, undefined);
  });

  describe('renaming', () => {
    const inConcert = createSheetMusicFileLink(kyrie, FOLDER.id);
    const inRoot = {
      ...inConcert,
      id: 'file-link:second',
      parentFolderId: ROOT,
    };
    const namesById = async () =>
      Object.fromEntries(
        (await sheetMusicLinks()).map(({ id, visibleName }) => [
          id,
          visibleName,
        ]),
      );
    const setLabel = async (label: string) => {
      const next = await updateStoredSheetMusic(OWNER_ID, (current) =>
        current.map((saved) => ({
          ...saved,
          source: { ...saved.source, label },
        })),
      );

      return next.length > 0;
    };
    const rename = (
      label: string,
      fileLink: RehearsalLibraryFileLinkNode = inConcert,
      changeRecord = () => setLabel(label),
    ) =>
      renameSheetMusicInRepository(repository, OWNER_ID, {
        changeRecord,
        fileLink,
        label,
      });

    beforeEach(async () => {
      await save(kyrie);
      await repository.saveLibraryNodes(OWNER_ID, {
        folders: [FOLDER],
        fileLinks: [inConcert, inRoot],
      });
    });

    it('lets every link follow the record where the name is free', async () => {
      await rename('Gloria');

      assert.deepEqual(await namesById(), {
        [inConcert.id]: undefined,
        [inRoot.id]: undefined,
      });
    });

    it('names another link where the name is taken, until the next rename', async () => {
      // The root holds the track `Kyrie alto`; the concert folder does not.
      await rename('Kyrie alto');
      assert.deepEqual(await namesById(), {
        [inConcert.id]: undefined,
        [inRoot.id]: 'Kyrie alto (sheet music)',
      });

      await rename('Sanctus');
      assert.deepEqual(await namesById(), {
        [inConcert.id]: undefined,
        [inRoot.id]: undefined,
      });
    });

    it('tells a copy in the same folder apart', async () => {
      const copy = {
        ...inRoot,
        parentFolderId: FOLDER.id,
        visibleName: 'Kyrie Copy',
      };

      await repository.saveLibraryFileLink(OWNER_ID, copy);
      await rename('Gloria', copy);

      assert.deepEqual(await namesById(), {
        [inConcert.id]: 'Gloria (sheet music)',
        [inRoot.id]: undefined,
      });
    });

    it('changes nothing when its own folder has the name', async () => {
      await assert.rejects(rename('Kyrie alto', inRoot), /already exists/);
      assert.deepEqual(await repository.listSheetMusic(OWNER_ID), [kyrie]);
      assert.deepEqual(await namesById(), {
        [inConcert.id]: undefined,
        [inRoot.id]: undefined,
      });
    });

    it('puts the old names back when the record could not be saved', async () => {
      await rename('Kyrie alto');
      const before = await namesById();

      await assert.rejects(
        rename('Sanctus', inConcert, () =>
          Promise.reject(new Error('storage is full')),
        ),
        /storage is full/,
      );
      assert.deepEqual(await namesById(), before);

      await assert.rejects(
        rename('Sanctus', inConcert, async () => false),
        /no longer in the library/,
      );
      assert.deepEqual(await namesById(), before);
    });
  });

  it('refuses a second item with its name in the same folder', async () => {
    await saveInFolder();

    await assert.rejects(
      repository.saveLibraryNodes(OWNER_ID, {
        folders: [{ ...FOLDER, id: 'folder:kyrie', name: 'kyrie' }],
        fileLinks: [
          { ...createSheetMusicFileLink(kyrie, ROOT), visibleName: undefined },
        ],
      }),
      /already exists/,
    );
  });

  it('removes only the record and its link, never what the track holds', async () => {
    await saveInFolder();
    await repository.deleteSheetMusic(OWNER_ID, kyrie.id);

    assert.deepEqual(await repository.listSheetMusic(OWNER_ID), []);
    assert.deepEqual(await sheetMusicLinks(), []);

    const [source] = await repository.listSources(OWNER_ID);

    assert.deepEqual(source?.sheetMusic, [kyrieOnTrack]);
  });

  it('goes with its last link, its folder, or a batch removal', async () => {
    await saveInFolder();
    const [link] = await sheetMusicLinks();

    await repository.removeLibraryFileLinks(OWNER_ID, [link?.id ?? '']);
    assert.deepEqual(await repository.listSheetMusic(OWNER_ID), []);

    await saveInFolder();
    await repository.deleteLibraryFolderNode(OWNER_ID, FOLDER.id);
    assert.deepEqual(await repository.listSheetMusic(OWNER_ID), []);

    await save(kyrie);
    const { collections } = await repository.removeLibraryEntities(OWNER_ID, {
      sheetMusicIds: [kyrie.id],
    });

    assert.deepEqual(collections.sheetMusic, []);
    assert.deepEqual(await repository.listSheetMusic(OWNER_ID), []);
  });

  it('keeps its place when a track is removed', async () => {
    await saveInFolder();
    await repository.deleteSource(OWNER_ID, track.id);

    assert.deepEqual(
      (await sheetMusicLinks()).map(({ parentFolderId }) => parentFolderId),
      [FOLDER.id],
    );
  });

  it('is replaced with the rest of the library', async () => {
    await saveInFolder();
    const tree = await repository.listLibraryFileTree(OWNER_ID);

    await repository.replaceLibrary(OWNER_ID, {
      sources: [],
      loops: [],
      playlists: [],
      composites: [],
      sheetMusic: [{ ...kyrie, id: 'sm-new' }],
      tree: { ...tree, fileLinks: [] },
    });

    assert.deepEqual(
      (await repository.listSheetMusic(OWNER_ID)).map(({ id }) => id),
      ['sm-new'],
    );
  });
});

describe('saved sheet music in a bundle', () => {
  const buildBundle = async (folderId?: string) => {
    const { bundle } = buildLibraryBundle({
      input: {
        ...(await loadCanonicalCollections(repository, OWNER_ID)),
        tree: await repository.listLibraryFileTree(OWNER_ID),
      },
      scope: folderId ? { kind: 'folder', folderId } : { kind: 'library' },
      author: { name: 'Dana' },
      createdAt: AT,
    });
    const parsed = parseLibraryBundle(JSON.stringify(bundle));

    return parsed.status === 'ok' ? parsed.bundle : assert.fail();
  };

  const importBundle = async (
    bundle: Awaited<ReturnType<typeof buildBundle>>,
    importId = 'imp1',
  ) => {
    const plan = planLibraryBundleImport({
      bundle,
      bundleName: 'backup.json',
      destinationFolderId: ROOT,
      importId,
      importedAt: AT,
      ownerId: OWNER_ID,
      state: {
        entityCollections: await loadCanonicalCollections(repository, OWNER_ID),
        tree: await repository.listLibraryFileTree(OWNER_ID),
      },
    });
    const result = await executeLibraryBundleImport({
      ownerId: OWNER_ID,
      plan,
      repository,
    });

    assert.equal(result.status, 'completed');

    return plan;
  };

  it('travels with the folder that holds it, under a bundle id', async () => {
    await saveInFolder();
    const bundle = await buildBundle(FOLDER.id);

    assert.deepEqual(bundle.sheetMusic, [
      { ...kyrie, id: 'm1', source: { ...kyrie.source, id: 'm1' } },
    ]);
    assert.deepEqual(
      bundle.fileLinks.map(({ entityId, parentFolderId }) => ({
        entityId,
        parentFolderId,
      })),
      [{ entityId: 'm1', parentFolderId: null }],
    );
  });

  it('leaves the list out when the folder holds none', async () => {
    await save(kyrie);
    await repository.saveLibraryNodes(OWNER_ID, { folders: [FOLDER] });

    assert.equal((await buildBundle(FOLDER.id)).sheetMusic, undefined);
  });

  it('is restored in its folder with its settings', async () => {
    await saveInFolder();
    const bundle = await buildBundle();

    await repository.deleteSheetMusic(OWNER_ID, kyrie.id);
    const plan = await importBundle(bundle);
    const [restored] = await repository.listSheetMusic(OWNER_ID);
    const [link] = await sheetMusicLinks();

    assert.equal(plan.summary.sheetMusic, 1);
    assert.deepEqual(
      restored?.source.partSelection,
      kyrie.source.partSelection,
    );
    assert.equal(restored?.importedFrom?.author, 'Dana');
    assert.equal(
      plan.folders.find(({ id }) => id === link?.parentFolderId)?.name,
      FOLDER.name,
    );
  });

  it('reuses a score that is already saved and links it into the import', async () => {
    await saveInFolder();
    const plan = await importBundle(await buildBundle());

    assert.equal(plan.summary.sheetMusic, 0);
    assert.deepEqual(await repository.listSheetMusic(OWNER_ID), [kyrie]);
    assert.deepEqual(
      (await sheetMusicLinks()).map(({ entityId }) => entityId),
      [kyrie.id, kyrie.id],
    );
  });

  it('tells a reused score that was renamed here apart from its neighbours', async () => {
    const trackLink = (
      await repository.listLibraryFileTree(OWNER_ID)
    ).fileLinks.find(({ entityKind }) => entityKind === 'track');

    await saveInFolder();
    await repository.saveLibraryFileLink(OWNER_ID, {
      ...(trackLink ?? assert.fail()),
      parentFolderId: FOLDER.id,
    });
    const bundle = await buildBundle(FOLDER.id);

    // Renamed after the share was made, to what the share's track is called.
    await repository.saveLibraryNodes(OWNER_ID, {
      fileLinks: [createSheetMusicFileLink(kyrie, ROOT)],
    });
    await updateStoredSheetMusic(OWNER_ID, (current) =>
      current.map((saved) => ({
        ...saved,
        source: { ...saved.source, label: 'Kyrie alto' },
      })),
    );
    const plan = await importBundle(bundle);
    const names = plan.fileLinks.map(({ entityKind, visibleName }) => [
      entityKind,
      visibleName,
    ]);

    assert.equal(
      names.filter(([, visibleName]) => visibleName === 'Kyrie alto Copy')
        .length,
      1,
    );
  });

  it('shows a reused score by its name here, whatever the share called it', async () => {
    await saveInFolder();
    await repository.saveLibraryFileLink(OWNER_ID, {
      ...createSheetMusicFileLink(kyrie, FOLDER.id),
      visibleName: 'Kyrie (sheet music)',
    });
    const bundle = await buildBundle(FOLDER.id);

    assert.equal(
      (await importBundle(bundle)).fileLinks[0]?.visibleName,
      'Kyrie (sheet music)',
    );

    await updateStoredSheetMusic(OWNER_ID, (current) =>
      current.map((saved) => ({
        ...saved,
        source: { ...saved.source, label: 'Gloria' },
      })),
    );
    assert.equal(
      (await importBundle(bundle, 'imp2')).fileLinks[0]?.visibleName,
      undefined,
    );
  });

  it('adds nothing twice when the same import runs again', async () => {
    await saveInFolder();
    const bundle = await buildBundle();

    await repository.deleteSheetMusic(OWNER_ID, kyrie.id);
    await importBundle(bundle);
    const again = await importBundle(bundle);

    assert.deepEqual(again.sheetMusic, []);
    assert.equal((await repository.listSheetMusic(OWNER_ID)).length, 1);
    assert.equal((await sheetMusicLinks()).length, 1);
  });
});
