import {
  buildMockFolder,
  buildMockSource,
  buildMockTrackCopy,
  MOCK_LIBRARY_ROOT_FOLDER_ID,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  chooseMenuItem,
  openTab,
  visibleText,
  waitUntil,
} from './page-helpers';
import { runScenario } from './scenario-runner';

// `Show in Add` remembers where it was chosen. From a track in a Files folder
// (Concerts / Spring), a track saved in Add goes into Spring, and a bulk
// import's review opens at Spring and files the import there. From the Tracks
// view, which has no folder, it clears a folder an earlier
// `Add tracks from Drive` left behind, so a save goes to the library root.
const OWNER = 'local-device-user';
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const DRIVE_FOLDER_ID = 'drive-folder-choir-parts';
const WAIT_MS = 5000;
const LOOKUP_SETTLE_MS = 500;

const mp3 = (id: string, name: string) => ({
  fileExtension: 'mp3',
  id,
  mimeType: 'audio/mpeg',
  modifiedTime: '2026-01-02T00:00:00.000Z',
  name,
  parents: [DRIVE_FOLDER_ID],
  size: '2000000',
});

const concerts = buildMockFolder('Concerts');
const spring = buildMockFolder('Spring', { parentFolderId: concerts.id });

// Alto is saved and filed in Spring; its Drive file sits in Choir Parts with
// the three tracks the scenario saves.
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
      {
        id: DRIVE_FOLDER_ID,
        mimeType: 'application/vnd.google-apps.folder',
        name: 'Choir Parts',
      },
      mp3('file-alto', 'Alto Part.mp3'),
      mp3('file-bass', 'Bass Part.mp3'),
      mp3('file-soprano', 'Soprano Part.mp3'),
      mp3('file-tenor', 'Tenor Part.mp3'),
    ],
    state: 'authorized',
  },
  library: {
    fileLinks: [buildMockTrackCopy(savedAlto, { folder: spring })],
    folders: [concerts, spring],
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
    const isFiledOnlyIn = async (driveFileId: string, folderId: string) => {
      const folders = await foldersOf(driveFileId);

      return folders.length === 1 && folders[0] === folderId;
    };
    const showAltoInAdd = async () => {
      // Add's Drive list has an Alto row too, so press the visible one.
      await page
        .getByLabel('Alto Part.mp3 options')
        .filter({ visible: true })
        .first()
        .click();
      await chooseMenuItem(page, 'Show in Add');
      // Add opens the Drive folder Alto is in. The second time Add is already
      // there, so give the location lookup a moment to finish first.
      await visibleText(page, 'Tenor Part.mp3').waitFor({ timeout: WAIT_MS });
      await page.waitForTimeout(LOOKUP_SETTLE_MS);
    };

    // Files: open Concerts / Spring and choose Show in Add on Alto.
    await openTab(page, 'Library');
    await visibleText(page, 'Concerts').click();
    await visibleText(page, 'Spring').click();
    await showAltoInAdd();
    await shot('1-show-in-add-from-spring');

    // Save one track from the row: it is filed in Spring only.
    await page.getByLabel('Save Tenor Part.mp3 to library').click();
    await waitUntil(
      () => isFiledOnlyIn('file-tenor', spring.id),
      'the track saved after Show in Add from Spring was not filed only there',
    );
    pass('Show in Add from a Files folder saves a track into that folder');

    // Again from Spring, now a bulk import: the review opens at Spring, under
    // Concerts, and the import lands there.
    await openTab(page, 'Library');
    await showAltoInAdd();
    await page
      .getByLabel('Select', { exact: true })
      .filter({ visible: true })
      .click();
    await visibleText(page, 'Bass Part.mp3').click();
    await page.getByText('1 selected').waitFor({ timeout: WAIT_MS });
    await page.getByText('Continue', { exact: true }).click();
    await page.getByText('Review import').waitFor({ timeout: WAIT_MS });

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
    await shot('2-review-opens-at-spring');
    await page.getByText('Confirm import', { exact: true }).click();
    await waitUntil(
      () => isFiledOnlyIn('file-bass', spring.id),
      'the bulk import after Show in Add from Spring was not filed there',
    );
    pass(
      'Show in Add from a Files folder opens the import review there and files the import there',
    );
    await page
      .getByText('Dismiss', { exact: true })
      .filter({ visible: true })
      .last()
      .click();
    await page
      .getByText('Review import')
      .filter({ visible: true })
      .waitFor({ state: 'hidden', timeout: WAIT_MS });

    // Leave a folder behind: Add tracks from Drive in Spring, then go back to
    // the Library without saving anything.
    await openTab(page, 'Library');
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
    await openTab(page, 'Library');

    // Tracks view: Show in Add on Alto, then save Soprano. It goes to the
    // library root, not to the Spring folder left behind.
    await page.getByText('Tracks', { exact: true }).first().click();
    await showAltoInAdd();
    await page.getByLabel('Save Soprano Part.mp3 to library').click();
    await waitUntil(
      () => isFiledOnlyIn('file-soprano', MOCK_LIBRARY_ROOT_FOLDER_ID),
      'the track saved after Show in Add from Tracks was not filed at the root',
    );
    await shot('3-saved-to-root-from-tracks');
    pass(
      'Show in Add outside Files clears a folder left behind, so the save goes to the root',
    );
  },
});
