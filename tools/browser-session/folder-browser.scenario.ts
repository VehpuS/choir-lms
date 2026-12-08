import type { Locator, Page } from 'playwright';

import { buildTrackRenameMockLibrary } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { chooseMenuItem, openTrackMenu, waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

// The shared folder picker, opened from a Files row's `Move to folder`: it
// browses, jumps by breadcrumb, searches the folder shown or the whole library,
// makes a folder, refuses a folder moving into itself, and offers the last
// destination as a chip. The footer keeps one position whatever the folder
// holds. Drive steps join once Save to Drive uses the picker (task 4.5).
const OWNER = 'local-device-user';
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const WAIT_MS = 5000;

type Tree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
  folders: { id: string; name: string; parentFolderId: string | null }[];
};
type Source = { id: string; name: string };

const box = async (locator: Locator) => {
  const bounds = await locator.boundingBox();

  if (!bounds) {
    throw new Error('the footer is not on screen');
  }

  return bounds;
};

/** The sheet's title over the rows: the folder shown. */
const waitForShownFolder = async (page: Page, verb: string, name: string) => {
  await page
    .getByLabel(new RegExp(`^${verb} here, ${name}( \\(current folder\\))?$`))
    .waitFor({ timeout: WAIT_MS });
};

void runScenario({
  library: buildTrackRenameMockLibrary(),
  steps: async ({ page, pass, session, shot }) => {
    await waitForTrack(page, 'Soprano Part');
    await openTrackMenu(page, 'Soprano Part');
    await chooseMenuItem(page, 'Move to folder');
    await waitForShownFolder(page, 'Move', 'Library');
    const cancel = page.getByRole('button', { name: 'Cancel', exact: true });
    const footerAtRoot = await box(cancel.last());

    // A folder with nothing in it, made from the picker, opens at once.
    await page.getByLabel('Open folder Archive').click();
    await waitForShownFolder(page, 'Move', 'Archive');
    await page.getByLabel('New folder').click();
    await page.getByLabel('Folder name').fill('Spring');
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await waitForShownFolder(page, 'Move', 'Spring');
    await page
      .getByText('No folders here. Move here, or make a new folder.')
      .waitFor({ timeout: WAIT_MS });
    const tree = await session.readStored<Tree>(TREE_KEY);
    const spring = tree?.folders.find(({ name }) => name === 'Spring');
    const archive = tree?.folders.find(({ name }) => name === 'Archive');

    if (!spring || spring.parentFolderId !== archive?.id) {
      throw new Error('the new folder was not saved inside Archive');
    }

    await shot('1-new-folder');
    pass('New folder makes a folder inside the one shown and opens it');

    const footerInEmptyFolder = await box(cancel.last());

    if (
      Math.abs(footerInEmptyFolder.y - footerAtRoot.y) > 1 ||
      Math.abs(footerInEmptyFolder.height - footerAtRoot.height) > 1
    ) {
      throw new Error(
        `the footer moved: ${footerAtRoot.y} at the root, ${footerInEmptyFolder.y} in an empty folder`,
      );
    }

    pass('The footer stays put between a full and an empty folder');

    // The breadcrumb jumps back up.
    const path = page.getByRole('navigation', { name: 'Folder path' });
    await path.getByText('Archive', { exact: true }).click();
    await waitForShownFolder(page, 'Move', 'Archive');
    pass('A breadcrumb segment goes back to that folder');

    // Search follows the folder shown, then widens to the whole library.
    const search = page.getByLabel('Search in Archive');
    await search.fill('spr');
    await search.press('Enter');
    await page
      .getByText('Results for “spr” in Archive and its subfolders')
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Open folder Spring').waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Search options').click();
    await chooseMenuItem(page, 'Search the whole library');
    await page
      .getByText('Results for “spr” in the whole library')
      .waitFor({ timeout: WAIT_MS });
    await shot('2-search-widened');
    pass('Search covers the folder shown, then the whole library');

    // A result opens at its own path; move there.
    await page.getByLabel('Open folder Spring').click();
    await waitForShownFolder(page, 'Move', 'Spring');
    await page.getByLabel('Move here, Spring').click();
    await page
      .getByLabel('Move here, Spring')
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    const moved = await session.readStored<Tree>(TREE_KEY);
    const soprano = (await session.readStored<Source[]>(SOURCES_KEY))?.find(
      ({ name }) => name === 'Soprano Part',
    );

    if (
      !moved?.fileLinks.some(
        ({ entityId, parentFolderId }) =>
          entityId === soprano?.id && parentFolderId === spring.id,
      )
    ) {
      throw new Error('the track was not saved in the chosen folder');
    }

    pass('Moving from a search result saves the track there');

    // The next move offers that folder as a recent chip.
    await page.getByLabel('Go to parent folder').first().click();
    await page.getByLabel('Go to parent folder').first().click();
    await waitForTrack(page, 'Alto Part');
    await openTrackMenu(page, 'Alto Part');
    await chooseMenuItem(page, 'Move to folder');
    await page.getByLabel('Go to Spring').click();
    await waitForShownFolder(page, 'Move', 'Spring');
    await shot('3-recent-chip');
    pass('A recent destination chip goes to that folder');
    await cancel.last().click();

    // A folder cannot move into itself or where it already is.
    await page.getByLabel('Rehearsal options').first().click();
    await chooseMenuItem(page, 'Move to folder');
    await page
      .getByLabel('Move here, Library (current folder)')
      .waitFor({ timeout: WAIT_MS });
    await page
      .getByText('The selection is already here.')
      .waitFor({ timeout: WAIT_MS });
    await page
      .getByText("A folder can't move into itself.")
      .waitFor({ timeout: WAIT_MS });
    await shot('4-blocked');
    pass('A blocked destination says why, and its row is dimmed');
  },
});
