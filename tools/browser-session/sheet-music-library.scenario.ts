import { readFileSync } from 'node:fs';

import {
  buildMockFolder,
  buildMockPdfSheetMusic,
  buildMockSavedSheetMusic,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// The Library `Sheet music` view (sheet-music-library batch 3): scores saved
// in the library above the ones only on tracks; `Copy to library` into a
// folder, after which the copy and the track's link change apart; a web link
// added from the view's `+`, refused the second time; a removal that leaves
// the track's link; and a Drive file that is added once the device can save it. Each change is checked in what the app saved.
const OWNER = 'local-device-user';
const SHEET_MUSIC_KEY = `choirlms:practice:sheet-music:${OWNER}`;
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const TREE_KEY = `choirlms:practice:library-tree:${OWNER}`;
const WAIT_MS = 10_000;
const SCORE_URL = 'https://mock-scores.test/soprano.pdf';
const LINK_URL = 'https://mock-scores.test/gloria.pdf';
const SCORE_FIXTURE =
  'packages/mobile-rehearsal-player/src/test-support/fixtures/snow-soprano-four-pages.pdf';

/** Makes the next save of the sheet music list fail, as on a full device. */
const FAIL_NEXT_SAVE = `(() => {
  const setItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function (key, value) {
    if (key === '${SHEET_MUSIC_KEY}') {
      Storage.prototype.setItem = setItem;
      throw new Error('storage is full');
    }
    return setItem.call(this, key, value);
  };
})()`;

type StoredScore = { id: string; source: { label: string } };
type StoredTrack = { name: string; sheetMusic?: { label: string }[] };
type StoredTree = {
  fileLinks: { entityId: string; parentFolderId: string }[];
};

const soprano = buildMockSource('Soprano Part', {
  sheetMusic: [buildMockPdfSheetMusic('Soprano score', SCORE_URL)],
});
const alto = buildMockSource('Alto Part');
const concert = buildMockFolder('Spring concert');
const saved = buildMockSavedSheetMusic(
  buildMockPdfSheetMusic('Kyrie', 'https://mock-scores.test/kyrie.pdf'),
);

void runScenario({
  drive: {
    files: [
      { id: 'file-sanctus', mimeType: 'application/pdf', name: 'Sanctus.pdf' },
    ],
    state: 'authorized',
  },
  library: {
    folders: [concert],
    playlists: [],
    sheetMusic: [saved],
    sources: [soprano, alto],
  },
  steps: async ({ page, pass, session, shot }) => {
    const storedLabels = async () =>
      ((await session.readStored<StoredScore[]>(SHEET_MUSIC_KEY)) ?? []).map(
        ({ source }) => source.label,
      );
    const trackLabels = async () =>
      (await session.readStored<StoredTrack[]>(SOURCES_KEY))
        ?.find(({ name }) => name === 'Soprano Part')
        ?.sheetMusic?.map(({ label }) => label);
    const see = (text: string) =>
      page.getByText(text, { exact: true }).first().waitFor({
        timeout: WAIT_MS,
      });
    const openMenu = (name: string) =>
      page.getByLabel(`${name} options`).first().click();

    await waitForTrack(page, 'Alto Part');
    await page.getByLabel('Show Sheet music library view').click();
    await see('In your library (1)');
    await see('Only on tracks (1)');
    await shot('1-view');
    pass('The view lists the saved score, then the one only on a track');

    await page.getByLabel('Copy Soprano score to library').click();
    await page.getByText('Spring concert', { exact: true }).last().click();
    await page.getByLabel('Copy here, Spring concert').waitFor({
      timeout: WAIT_MS,
    });
    await page.getByText(/^Soprano Part keeps its own link/).waitFor({
      timeout: WAIT_MS,
    });
    await shot('2-copy-to-folder');
    await page.getByLabel('Copy here, Spring concert').click();
    await see('In your library (2)');
    await waitUntil(async () => {
      const copy = (
        await session.readStored<StoredScore[]>(SHEET_MUSIC_KEY)
      )?.find(({ source }) => source.label === 'Soprano score');
      const link = (
        await session.readStored<StoredTree>(TREE_KEY)
      )?.fileLinks.find(({ entityId }) => entityId === copy?.id);

      return link?.parentFolderId === concert.id;
    }, 'the copy was not filed in the chosen folder');
    await shot('3-copied');
    pass('Copy to library saves the score in the chosen folder');

    await openMenu('Soprano score');
    await page.getByText('Rename', { exact: true }).last().click();
    await page.getByRole('textbox').last().fill('My part');
    await page.getByText('Rename', { exact: true }).last().click();
    await see('My part');
    await waitUntil(
      async () => (await storedLabels()).includes('My part'),
      'the copy was not renamed',
    );
    if ((await trackLabels())?.join() !== 'Soprano score') {
      throw new Error('renaming the copy changed the track’s sheet music');
    }
    pass('Renaming the copy leaves the track’s link as it was');

    for (const [attempt, expected] of [
      ['first', 'In your library (3)'],
      ['again', 'Already in your library as Gloria.'],
    ] as const) {
      await page.getByLabel('Add sheet music', { exact: true }).last().click();
      await see('Saves to Library. You can move it later.');
      await page.getByText('From a web link', { exact: true }).click();
      await page.getByLabel('Web link').fill(LINK_URL);
      await page.getByLabel('Label', { exact: true }).fill('Gloria');
      await page.getByText('Add', { exact: true }).last().click();
      await see(expected);
      await shot(`4-add-link-${attempt}`);
    }
    await page.getByText('Back', { exact: true }).last().click();
    await page.getByText('Cancel', { exact: true }).last().click();
    pass('A web link is added once, and named when it is added again');

    const removeMyPart = async () => {
      await openMenu('My part');
      await page
        .getByText('Remove from library', { exact: true })
        .last()
        .click();
      await page
        .getByRole('button', { name: 'Remove from library' })
        .last()
        .click();
    };

    await page.evaluate(FAIL_NEXT_SAVE);
    await removeMyPart();
    await see('Could not remove from library');
    await see('In your library (3)');
    await shot('5-remove-failed');
    pass('A removal that could not be saved says so and keeps the score');

    await removeMyPart();
    await see('In your library (2)');
    await see('Only on tracks (1)');
    if ((await trackLabels())?.join() !== 'Soprano score') {
      throw new Error('removing the copy took the track’s sheet music');
    }
    await shot('6-removed');
    pass('Removing the copy leaves the score on its track');

    await page.getByLabel('Add sheet music', { exact: true }).last().click();
    await page.getByLabel('From Google Drive').click();
    const driveFile = page.getByText('Sanctus.pdf', { exact: true });
    await driveFile.waitFor({ timeout: WAIT_MS });
    await page.evaluate(FAIL_NEXT_SAVE);
    await driveFile.click();
    await see('The sheet music could not be added. Try again.');
    await shot('7-drive-save-failed');
    await driveFile.click();
    await see('In your library (3)');
    pass('A Drive file that could not be saved says so and can be tried again');

    await page.getByText('Soprano score', { exact: true }).first().click();
    await page.getByLabel('Close sheet music').waitFor({ timeout: WAIT_MS });
    await shot('8-open-from-track');
    pass('A score only on a track opens from the view');
  },
  webFiles: {
    [SCORE_URL]: {
      body: readFileSync(SCORE_FIXTURE),
      contentType: 'application/pdf',
    },
  },
});
