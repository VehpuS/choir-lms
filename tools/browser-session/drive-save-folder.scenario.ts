import { buildMockComposite } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// The shared folder picker over Google Drive, opened from a composite's
// Export… sheet: it lists Drive folders, makes a new one inside the folder
// shown, refuses the Shared with you root itself, finds a folder by name, and the chosen folder comes
// back to the export, and the picker reopens there next time.
const RECENT_EXPORTS_KEY = 'choirlms.folder-browser.recent.drive-export';
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const WAIT_MS = 5000;

const alto = buildMockSource('Alto Part');
const soprano = buildMockSource('Soprano Part');
const kyrie = buildMockComposite('Kyrie mix', [
  { source: soprano, mine: true },
  { source: alto },
]);
const tone = buildToneMedia({ seconds: 20 });

void runScenario({
  // The composite needs a Blob in IndexedDB, as in `composites`.
  requires: ['chromium', 'firefox'],
  drive: {
    files: [
      {
        id: 'folder-choir',
        mimeType: FOLDER_MIME,
        name: 'Choir',
        parents: ['root'],
      },
    ],
    media: { [alto.driveFileId]: tone, [soprano.driveFileId]: tone },
    state: 'authorized',
    writeAccess: true,
  },
  library: { composites: [kyrie], playlists: [], sources: [alto, soprano] },
  steps: async ({ page, pass, session, shot }) => {
    const openFolderPicker = async () => {
      await page.getByLabel(/^(Choose a folder|Change)$/).click();
      await page
        .getByText('Choose a Drive folder', { exact: true })
        .waitFor({ timeout: WAIT_MS });
    };

    await waitForTrack(page, 'Alto Part').catch(() => undefined);
    await page.getByText('Composites', { exact: true }).first().click();
    await page.getByText('Kyrie mix', { exact: true }).first().click();
    await page.getByText(/^Playing · /).waitFor({ timeout: WAIT_MS });
    await page.getByLabel(/^Now playing:/).click();
    await page.getByLabel('Export…').click();
    await page.getByLabel('File name').waitFor({ timeout: WAIT_MS });

    // My Drive lists its folders; a new one is made inside the folder shown.
    await openFolderPicker();
    await page.getByLabel('Open folder Choir').click();
    await page.getByLabel('Save here, Choir').waitFor({ timeout: WAIT_MS });
    await page.getByLabel('New folder').click();
    await page.getByLabel('Folder name').fill('Exports');
    await page.getByRole('button', { name: 'Create', exact: true }).click();
    await page.getByLabel('Save here, Exports').waitFor({ timeout: WAIT_MS });

    const made = session.drive.store
      .list(`mimeType = '${FOLDER_MIME}' and trashed = false`)
      .find(({ name }) => name === 'Exports');

    if (!made?.parents?.includes('folder-choir')) {
      throw new Error('the new Drive folder was not made inside Choir');
    }

    await shot('1-new-drive-folder');
    pass('New folder makes a Drive folder inside the one shown and opens it');

    // Shared with you is a list of folders: nothing is saved or made there.
    const roots = page.getByRole('tablist').last();

    await roots.getByText('Shared with you', { exact: true }).click();
    await page
      .getByText('Open a shared folder to save into it.')
      .waitFor({ timeout: WAIT_MS });

    if (await page.getByLabel('New folder').count()) {
      throw new Error('New folder is offered at the Shared with you root');
    }

    await shot('2-shared-root');
    pass('The Shared with you root refuses Save here and offers no New folder');

    // Search finds the new folder by name and opens it where it lives.
    await roots.getByText('My Drive', { exact: true }).click();
    const search = page.getByLabel('Search all of Drive');
    await search.fill('expo');
    await search.press('Enter');
    await page.getByLabel('Open folder Exports').click();
    await page.getByLabel('Save here, Exports').waitFor({ timeout: WAIT_MS });
    await page
      .getByRole('navigation', { name: 'Folder path' })
      .getByText('Choir', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('3-searched');
    pass('Search finds a Drive folder by name and opens it under its parents');

    // Save there.
    await page.getByLabel('Save here, Exports').click();
    await page.getByLabel('Change').waitFor({ timeout: WAIT_MS });
    await page.getByText('Exports', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    pass('The chosen folder comes back to the export sheet');

    await waitUntil(async () => {
      const recents =
        (await session.readStored<{ path: { id: string }[] }[]>(
          RECENT_EXPORTS_KEY,
        )) ?? [];

      return recents[0]?.path.at(-1)?.id === made.id;
    }, 'the export folder was not remembered');

    // The next time, the picker opens at the last export folder.
    await openFolderPicker();
    await page.getByLabel('Save here, Exports').waitFor({ timeout: WAIT_MS });
    await shot('4-reopened-at-last-folder');
    pass('The picker reopens at the last export folder');
  },
});
