import {
  buildMockFolder,
  buildMockSource,
  buildMockTrackCopy,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { openTab, visibleText, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// `Add tracks from Drive` from a Files folder keeps that folder through a bulk
// import: the review opens at the folder Files was showing (with its parents
// on the path), not at the last import destination or the library root, and
// the import lands there. A plain import from the Add tab first makes Archive
// the last destination, so the review opening at Spring proves the staged
// folder wins.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const RECENT_IMPORTS_KEY = 'choirlms.folder-browser.recent.library-import';
const WAIT_MS = 5000;
const DESKTOP = { height: 900, width: 1440 };

const mp3 = (id: string, name: string) => ({
  fileExtension: 'mp3',
  id,
  mimeType: 'audio/mpeg',
  modifiedTime: '2026-01-02T00:00:00.000Z',
  name,
  size: '2000000',
});

const concerts = buildMockFolder('Concerts');
const spring = buildMockFolder('Spring', { parentFolderId: concerts.id });
const archive = buildMockFolder('Archive');

// Alto is already filed in Spring, so a plan against Spring counts it as
// already in the destination, and a plan against any other folder does not.
const savedAlto = buildMockSource('Alto Part.mp3', {
  driveFileId: 'file-alto',
  extension: 'mp3',
});

type StoredSource = { driveFileId: string; id: string };
type Tree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
};

void runScenario({
  drive: {
    files: [
      mp3('file-alto', 'Alto Part.mp3'),
      mp3('file-bass', 'Bass Part.mp3'),
      mp3('file-tenor', 'Tenor Part.mp3'),
    ],
    state: 'authorized',
  },
  library: {
    fileLinks: [buildMockTrackCopy(savedAlto, { folder: spring })],
    folders: [concerts, spring, archive],
    playlists: [],
    sources: [savedAlto],
  },
  steps: async ({ page, pass, session, shot }) => {
    const foldersOf = async (driveFileId: string) => {
      const source = (
        (await session.readStored<StoredSource[]>(SOURCES_KEY)) ?? []
      ).find((stored) => stored.driveFileId === driveFileId);
      const tree = await session.readStored<Tree>(TREE_KEY);

      return (tree?.fileLinks ?? [])
        .filter(({ entityId }) => entityId === source?.id)
        .map(({ parentFolderId }) => parentFolderId);
    };
    const summary = (label: string) =>
      page
        .getByText(label, { exact: true })
        .filter({ visible: true })
        .locator('xpath=following-sibling::*[1]')
        .first();
    const selectAndReview = async (names: string[]) => {
      await visibleText(page, names[0]).waitFor({ timeout: WAIT_MS });
      await page
        .getByLabel('Select', { exact: true })
        .filter({ visible: true })
        .click();

      for (const name of names) {
        await visibleText(page, name).click();
      }

      await page
        .getByText(`${names.length} selected`)
        .waitFor({ timeout: WAIT_MS });
      await page.getByText('Continue', { exact: true }).click();
      await page.getByText('Review import').waitFor({ timeout: WAIT_MS });
    };

    // A plain import from the Add tab into Archive: Archive becomes the last
    // import destination.
    await openTab(page, 'Add');
    await selectAndReview(['Bass Part.mp3']);
    await page.getByLabel('Open folder Archive').click();
    await page.getByText('Import here', { exact: true }).click();
    await waitUntil(
      async () => (await foldersOf('file-bass')).includes(archive.id),
      'the first import did not land in Archive',
    );
    await waitUntil(async () => {
      const recents =
        (await session.readStored<{ path: { id: string }[] }[]>(
          RECENT_IMPORTS_KEY,
        )) ?? [];

      return recents[0]?.path.at(-1)?.id === archive.id;
    }, 'Archive was not remembered as the last import destination');
    pass('A plain import remembers Archive as the last destination');
    // Leave the finished review so Add shows the Drive list again.
    await page
      .getByText('Dismiss', { exact: true })
      .filter({ visible: true })
      .last()
      .click();
    await page
      .getByText('Review import')
      .filter({ visible: true })
      .waitFor({ state: 'hidden', timeout: WAIT_MS });

    // Files: open Concerts / Spring and choose Add tracks from Drive there.
    await openTab(page, 'Library');
    await visibleText(page, 'Concerts').click();
    await visibleText(page, 'Spring').click();
    await page
      .getByLabel('Create in Spring')
      .filter({ visible: true })
      .first()
      .click();
    await page
      .getByText('Add tracks from Drive', { exact: true })
      .filter({ visible: true })
      .last()
      .click();
    await shot('1-add-from-spring');

    // Bulk-select Alto and Tenor in Add and review: the review opens at
    // Spring, under Concerts, and plans against it.
    await selectAndReview(['Alto Part.mp3', 'Tenor Part.mp3']);
    // Wide enough for the counts to show beside the folders.
    await page.setViewportSize(DESKTOP);

    const path = page
      .getByRole('navigation', { name: 'Folder path' })
      .filter({ visible: true })
      .last();

    await path
      .locator('[aria-current="location"]', { hasText: 'Spring' })
      .waitFor({ timeout: WAIT_MS });
    await path
      .getByText('Concerts', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () =>
        (await summary('Already in destination').textContent()) === '1',
      'the review did not plan against Spring (Alto is already filed there)',
    );
    await waitUntil(
      async () => (await summary('New tracks').textContent()) === '1',
      'the review did not count Tenor as the one new track',
    );
    await shot('2-review-opens-at-spring');
    pass(
      'The review opens at the Files folder it was started from, with its parents, not the last destination',
    );

    // Confirm: Tenor lands in Spring.
    await page.getByText('Import here', { exact: true }).click();
    await waitUntil(async () => {
      const folders = await foldersOf('file-tenor');

      return folders.length === 1 && folders[0] === spring.id;
    }, 'the imported track was not filed in Spring');
    await shot('3-imported-into-spring');
    pass('Import here files the new track in the folder it started from');

    // Alto, already in Spring, is not filed there a second time.
    if (
      (await foldersOf('file-alto')).filter((id) => id === spring.id).length !==
      1
    ) {
      throw new Error('the track already in Spring was filed there twice');
    }

    pass('A track already in the folder is not filed there twice');
  },
});
