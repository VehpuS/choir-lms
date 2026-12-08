import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { openTab, visibleText, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// The Add tab against the mock Drive: browse My Drive and a folder, search by
// name (which looks in every folder), open a folder found by search and return
// to the results, and switch to Shared with you. The mock answers browse and
// name queries the way Drive does, and records the queries, so what the app
// asked is checked as well as what it shows.
const WAIT_MS = 5000;
const FOLDER_MIME = 'application/vnd.google-apps.folder';
const FOLDER_ID = 'folder-rehearsal';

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
];

void runScenario({
  drive: { files, state: 'authorized' },
  library: { playlists: [], sources: [buildMockSource('Soprano Part')] },
  steps: async ({ page, pass, session, shot }) => {
    const queried = (text: string) =>
      session.drive.listQueries.some((query) => query.includes(text));

    await openTab(page, 'Add');

    // Browse My Drive: its folder and the tracks in it, not the one in the folder.
    await visibleText(page, 'Rehearsal Audio').waitFor({ timeout: WAIT_MS });
    await visibleText(page, 'Alto Part.mp3').waitFor({ timeout: WAIT_MS });
    await visibleText(page, 'Bass Part.mp3').waitFor({ timeout: WAIT_MS });
    await page.getByText('MP3 · 1.9 MB').first().waitFor({ timeout: WAIT_MS });
    if (await visibleText(page, 'Tenor Part.mp3').count()) {
      throw new Error('a file inside a folder was listed at the top level');
    }

    if (!queried("'root' in parents")) {
      throw new Error('browsing did not ask Drive for the root folder');
    }

    await shot('1-my-drive');
    pass(
      'My Drive lists its folder and its tracks, not what is inside the folder',
    );

    // Open the folder.
    await visibleText(page, 'Rehearsal Audio').click();
    await visibleText(page, 'Tenor Part.mp3').waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => queried(`'${FOLDER_ID}' in parents`),
      'opening the folder did not ask Drive for its contents',
    );
    await shot('2-folder');
    pass('Opening a folder lists what is inside it');

    // Inside a folder, search is limited to that folder.
    await page.getByLabel('Search Google Drive').click();
    await page.getByRole('textbox').first().fill('bass');
    await page.keyboard.press('Enter');
    await page.getByText('No search results').waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () =>
        session.drive.listQueries.some(
          (query) =>
            query.includes(`'${FOLDER_ID}' in parents`) &&
            query.includes("name contains 'bass'"),
        ),
      'the search inside the folder was not limited to it',
    );
    await shot('3-search-in-folder');
    pass('Searching inside a folder looks only in that folder');

    // From My Drive, a name search looks in every folder.
    await page.getByLabel('Close search').click();
    await page
      .getByRole('tablist')
      .filter({ visible: true })
      .getByText('My Drive', { exact: true })
      .click();
    await visibleText(page, 'Alto Part.mp3').waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Search Google Drive').click();
    await page.getByRole('textbox').first().fill('bass');
    await page.keyboard.press('Enter');
    await visibleText(page, 'Bass Part.mp3').waitFor({ timeout: WAIT_MS });
    await page
      .getByText('CURRENT SEARCH SCOPE', { exact: false })
      .waitFor({ timeout: WAIT_MS });
    if (await visibleText(page, 'Alto Part.mp3').count()) {
      throw new Error('the search listed a file that does not match');
    }

    await shot('4-search-bass');
    pass('Searching a name from My Drive lists only the matching files');

    await page.getByRole('textbox').first().fill('tenor');
    await page.keyboard.press('Enter');
    await visibleText(page, 'Tenor Part.mp3').waitFor({ timeout: WAIT_MS });
    await shot('5-search-tenor');
    pass('A name search from My Drive finds a file inside a folder');

    // A folder found by search opens at its place in Drive, and `Search
    // results` brings the finished search back.
    await page.getByRole('textbox').first().fill('rehearsal');
    await page.keyboard.press('Enter');
    await visibleText(page, 'Rehearsal Audio').click();
    await visibleText(page, 'Tenor Part.mp3').waitFor({ timeout: WAIT_MS });
    await page
      .getByRole('button', { name: 'My Drive' })
      .filter({ visible: true })
      .last()
      .waitFor({ timeout: WAIT_MS });
    await shot('6-search-folder-opened');
    await page.getByText('Search results', { exact: true }).click();
    await visibleText(page, 'Rehearsal Audio').waitFor({ timeout: WAIT_MS });
    if (await visibleText(page, 'Tenor Part.mp3').count()) {
      throw new Error('Search results did not leave the opened folder');
    }

    await shot('7-search-results-again');
    pass(
      'A folder found by search opens under My Drive, and Search results returns',
    );
  },
});
