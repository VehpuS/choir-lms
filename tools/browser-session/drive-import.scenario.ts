import {
  buildMockFolder,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  expectNoHorizontalOverflow,
  openTab,
  visibleText,
  waitUntil,
} from './page-helpers';
import { runScenario } from './scenario-runner';

// Adding from Drive: save one track from the Add tab, then select a folder and
// a track and review the import (what will be created, what is already in the
// library) behind the fixed summary bar, flatten or keep the folder structure,
// browse to the library folder to import into, make a folder there with New
// folder, and import. A phone on its side and a wide window show the counts
// beside the folders instead. Then move what the import created with
// `Move N items…` (unified-folder-browser 5.4), undo it, move again and open
// the folder (F.6). Each step is checked on screen and in what the app saved.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const WAIT_MS = 5000;
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FOLDER_ID = 'folder-rehearsal';
const PORTRAIT = { height: 844, width: 390 };
const LANDSCAPE = { height: 390, width: 844 };
const DESKTOP = { height: 900, width: 1440 };
const LEAST_ROWS_HEIGHT = 88;
const RECENT_IMPORTS_KEY = 'choirlms.folder-browser.recent.library-import';

const mp3 = (id: string, name: string, parents?: string[]) => ({
  fileExtension: 'mp3',
  id,
  mimeType: 'audio/mpeg',
  modifiedTime: '2026-01-02T00:00:00.000Z',
  name,
  ...(parents ? { parents } : {}),
  size: '2000000',
});

const files = [
  { id: FOLDER_ID, mimeType: FOLDER_MIME, name: 'Rehearsal Audio' },
  mp3('file-alto', 'Alto Part.mp3'),
  mp3('file-bass', 'Bass Part.mp3'),
  mp3('file-tenor', 'Tenor Part.mp3', [FOLDER_ID]),
  mp3('file-soprano', 'Soprano Part.mp3', [FOLDER_ID]),
];

// Already in the library from the same Drive file as "Alto Part.mp3".
const savedAlto = buildMockSource('Alto Part.mp3', {
  driveFileId: 'file-alto',
  extension: 'mp3',
});

type StoredSource = { driveFileId: string; name: string };
const concerts = buildMockFolder('Concerts');
const archive = buildMockFolder('Archive');

type Tree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
  folders: { id: string; name: string; parentFolderId: string | null }[];
};

void runScenario({
  drive: { files, state: 'authorized' },
  library: {
    folders: [concerts, archive],
    playlists: [],
    sources: [savedAlto],
  },
  steps: async ({ page, pass, session, shot }) => {
    const savedDriveIds = async () =>
      ((await session.readStored<StoredSource[]>(SOURCES_KEY)) ?? [])
        .map(({ driveFileId }) => driveFileId)
        .sort();
    const summary = (label: string) =>
      page
        .getByText(label, { exact: true })
        .locator('xpath=following-sibling::*[1]')
        .first();
    const bar = page.getByRole('button', { name: /^Import summary: / });
    const importHere = page.getByLabel(/^Import here, /);
    const folderCount = page.getByText('Folders to create', { exact: true });
    const boxOf = async (locator: typeof bar) => {
      const box = await locator.boundingBox();

      if (!box) {
        throw new Error('a control of the import review is not in view');
      }

      return box;
    };

    await openTab(page, 'Add');
    await visibleText(page, 'Bass Part.mp3').waitFor({ timeout: WAIT_MS });

    // A track already in the library says so; saving another adds it.
    await page.getByLabel('Save Bass Part.mp3 to library').click();
    await page.getByText('Saved to library').waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await savedDriveIds()).includes('file-bass'),
      'the saved track is not in the library',
    );
    await shot('1-saved');
    pass('Save adds the track to the library and the row shows Saved');
    await page.getByText('Dismiss', { exact: true }).click();

    // Select a folder and a track, and review.
    await page
      .getByLabel('Select', { exact: true })
      .filter({ visible: true })
      .click();
    await visibleText(page, 'Rehearsal Audio').click();
    await visibleText(page, 'Alto Part.mp3').click();
    await page.getByText('2 selected').waitFor({ timeout: WAIT_MS });
    await shot('2-selected');
    await page.getByText('Continue', { exact: true }).click();
    await page.getByText('Review import').waitFor({ timeout: WAIT_MS });
    await page
      .getByLabel(
        'Import summary: 2 new tracks, 1 new folder, 1 already here, 2 items selected',
      )
      .waitFor({ timeout: WAIT_MS });
    await expectNoHorizontalOverflow(page);
    await shot('3-review');

    // The bar swaps the folders for the counts without moving the buttons.
    const closed = [await boxOf(bar), await boxOf(importHere)];

    await bar.click();
    await page.getByText('Preserve structure').waitFor({ timeout: WAIT_MS });
    await page
      .getByLabel('Remove Rehearsal Audio from selection')
      .waitFor({ timeout: WAIT_MS });

    const opened = [await boxOf(bar), await boxOf(importHere)];

    if (opened.some(({ y }, index) => Math.abs(y - closed[index].y) > 1)) {
      throw new Error('opening the details moved the bar or Import here');
    }

    await shot('3b-details');
    pass('The summary bar opens the counts and items, and nothing else moves');

    // The folder holds two new tracks; Alto is already in the library.
    await waitUntil(
      async () => (await summary('Folders to create').textContent()) === '1',
      'the review did not count the folder to create',
    );
    await waitUntil(
      async () => (await summary('New tracks').textContent()) === '2',
      'the review did not count the two new tracks in the folder',
    );
    await waitUntil(
      async () =>
        (await summary('Already in destination').textContent()) === '1',
      'the review did not count the track already in the library',
    );
    pass(
      'The review counts the folder, the new tracks, and the one already in the library',
    );

    // Flatten drops the folder structure.
    await page.getByText('Flatten', { exact: true }).click();
    await waitUntil(
      async () => (await summary('Folders to create').textContent()) === '0',
      'Flatten still creates the folder',
    );
    await shot('4-flatten');
    pass('Flatten leaves no folder to create');

    await page.getByText('Preserve structure', { exact: true }).click();
    await waitUntil(
      async () => (await summary('Folders to create').textContent()) === '1',
      'Preserve structure did not bring the folder back',
    );

    await page.keyboard.press('Escape');
    await folderCount.waitFor({ state: 'hidden', timeout: WAIT_MS });
    pass('Escape closes the details');

    // On its side and on a wide window the details stay beside the folders.
    await page.setViewportSize(DESKTOP);
    await folderCount.waitFor({ timeout: WAIT_MS });

    if (await bar.count()) {
      throw new Error('a wide window shows the bar as well as the details');
    }

    await shot('4b-desktop');
    await page.setViewportSize(LANDSCAPE);
    await folderCount.waitFor({ timeout: WAIT_MS });
    await expectNoHorizontalOverflow(page);
    await page.getByLabel('New folder', { exact: true }).click();
    await page.getByLabel('Folder name').fill('Encores');
    await shot('4c-landscape-new-folder');
    await page
      .getByRole('button', { name: 'Create', exact: true })
      .scrollIntoViewIfNeeded();
    await page
      .getByLabel('Folder name')
      .locator('xpath=..')
      .getByRole('button', { name: 'Cancel', exact: true })
      .click();
    await page.getByLabel('Folder name').waitFor({ state: 'hidden' });

    // The rows scroll in what the fixed parts leave; two must stay in view.
    const rowsHeight = await page
      .getByLabel('Open folder Concerts')
      .evaluate((row) => {
        let area = row.parentElement;

        while (area && getComputedStyle(area).overflowY !== 'auto') {
          area = area.parentElement;
        }

        return area?.clientHeight ?? 0;
      });

    if (rowsHeight < LEAST_ROWS_HEIGHT) {
      throw new Error(`on its side only ${rowsHeight}px is left for the rows`);
    }

    pass(
      'On its side the folders, their new name and the details fit together',
    );

    await page.setViewportSize(PORTRAIT);

    // The destination is the library folder shown; Concerts holds no Alto.
    await page.getByLabel('Open folder Concerts').click();
    await page
      .getByRole('navigation', { name: 'Folder path' })
      .waitFor({ timeout: WAIT_MS });
    await page
      .getByLabel(
        'Import summary: 2 new tracks, 1 new folder, 1 reused, 2 items selected',
      )
      .waitFor({ timeout: WAIT_MS });
    await shot('4d-destination');
    pass('Opening a library folder makes it the import destination');

    // New folder closes the details, makes a folder in Concerts and opens it.
    await bar.click();
    await folderCount.waitFor({ timeout: WAIT_MS });
    await page.getByLabel('New folder', { exact: true }).click();
    await folderCount.waitFor({ state: 'hidden', timeout: WAIT_MS });
    await page.getByLabel('Folder name').fill('Spring');
    await shot('4e-new-folder');
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await page.getByLabel('Import here, Spring').waitFor({ timeout: WAIT_MS });

    const withSpring = await session.readStored<Tree>(TREE_KEY);

    if (
      withSpring?.folders.find(({ name }) => name === 'Spring')
        ?.parentFolderId !== concerts.id
    ) {
      throw new Error('New folder did not save Spring inside Concerts');
    }

    await shot('4f-in-new-folder');
    pass(
      'New folder in the review makes a folder in the one shown and opens it',
    );

    await page.getByLabel('Go to parent folder').click();
    await page
      .getByLabel('Import here, Concerts')
      .waitFor({ timeout: WAIT_MS });

    // Import: the tracks and the folder are saved.
    await page.getByText('Import here', { exact: true }).click();
    await waitUntil(async () => {
      const ids = await savedDriveIds();

      return ['file-soprano', 'file-tenor'].every((id) => ids.includes(id));
    }, 'the imported tracks are not in the library');

    const tree = await session.readStored<Tree>(TREE_KEY);

    const created = tree?.folders.find(
      ({ name }) => name === 'Rehearsal Audio',
    );

    if (created?.parentFolderId !== concerts.id) {
      throw new Error('the Rehearsal Audio folder was not created in Concerts');
    }

    await shot('5-imported');
    pass('Import here saves the new tracks and creates the folder');

    const recents =
      (await session.readStored<{ path: { id: string }[] }[]>(
        RECENT_IMPORTS_KEY,
      )) ?? [];

    if (recents[0]?.path.at(-1)?.id !== concerts.id) {
      throw new Error('the import destination was not remembered');
    }

    pass('The import destination is remembered for next time');

    // Alto was not added a second time.
    const ids = await savedDriveIds();

    if (ids.filter((id) => id === 'file-alto').length !== 1) {
      throw new Error('the track that was already saved was added again');
    }

    pass('A track that is already in the library is not added twice');

    // Move what the import created at Concerts: its folder and Alto's link.
    const moveImported = page.getByLabel('Move 2 items…');

    await moveImported.click();
    await page
      .getByLabel('Open folder Archive')
      .filter({ visible: true })
      .last()
      .click();
    await page.getByLabel('Move here, Archive').click();
    await page
      .getByText('2 items moved to Archive.', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await waitUntil(async () => {
      const moved = await session.readStored<Tree>(TREE_KEY);
      const folder = moved?.folders.find(({ id }) => id === created.id);
      const altoLinks = (moved?.fileLinks ?? []).filter(
        ({ entityId }) => entityId === savedAlto.id,
      );

      return (
        folder?.parentFolderId === archive.id &&
        altoLinks.some(({ parentFolderId }) => parentFolderId === archive.id) &&
        !altoLinks.some(({ parentFolderId }) => parentFolderId === concerts.id)
      );
    }, 'the imported folder and track were not moved to Archive');

    if (await moveImported.isVisible()) {
      throw new Error('Move 2 items… is still offered after the move');
    }

    await shot('6-moved');
    pass('Move N items… moves what the import created into another folder');

    // Undo puts them back, and the move is offered again; Open shows the
    // folder they went to (unified-folder-browser F.6).
    const parentOfCreated = async () =>
      (await session.readStored<Tree>(TREE_KEY))?.folders.find(
        ({ id }) => id === created.id,
      )?.parentFolderId;

    await page.getByLabel('Undo', { exact: true }).click();
    await page
      .getByText('The change was reversed.', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await parentOfCreated()) === concerts.id,
      'Undo did not put the imported folder back in Concerts',
    );
    await moveImported.waitFor({ timeout: WAIT_MS });
    pass('Undo puts the moved items back and offers the move again');

    await moveImported.click();
    await page
      .getByLabel('Open folder Archive')
      .filter({ visible: true })
      .last()
      .click();
    await page.getByLabel('Move here, Archive').click();
    await waitUntil(
      async () => (await parentOfCreated()) === archive.id,
      'the second move did not reach Archive',
    );
    await page.getByLabel('Open Archive', { exact: true }).click();
    await page
      .getByRole('navigation', { name: 'Folder path' })
      .filter({ visible: true })
      .first()
      .locator('[aria-current="location"]', { hasText: 'Archive' })
      .waitFor({ timeout: WAIT_MS });
    await shot('7-opened');
    pass('Open shows the folder the imported items went to in Files');
  },
});
