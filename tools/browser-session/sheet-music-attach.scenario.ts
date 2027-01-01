// Sheet music from the library onto tracks (sheet-music-marks section 4):
// `Add to tracks` links a saved score to two tracks at once, and
// leaves the third alone; a track's own sheet takes a score `From your library`;
// the same file is refused the second time. Each link is checked in what the
// app saved, and the library's score stays.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildMockPdfSheetMusic,
  buildMockSavedSheetMusic,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import {
  openTab,
  openTrackMenu,
  waitForTrack,
  waitUntil,
} from './page-helpers';
import { runScenario } from './scenario-runner';

const OWNER = 'local-device-user';
const SHEET_MUSIC_KEY = `choirlms:practice:sheet-music:${OWNER}`;
const SOURCES_KEY = `choirlms:practice:sources:${OWNER}`;
const WAIT_MS = 15_000;
const KYRIE_URL = 'https://mock-scores.test/kyrie.pdf';
const SCORE_FIXTURE =
  'packages/mobile-rehearsal-player/src/test-support/fixtures/snow-soprano-four-pages.pdf';

type StoredTrack = {
  name: string;
  sheetMusic?: { id: string; label: string; location: { url?: string } }[];
};

const kyrie = buildMockSavedSheetMusic(
  buildMockPdfSheetMusic('Kyrie', KYRIE_URL),
);

void runScenario({
  library: {
    playlists: [],
    sheetMusic: [kyrie],
    sources: ['Soprano Part', 'Alto Part', 'Bass Part'].map((name) =>
      buildMockSource(name),
    ),
  },
  steps: async ({ page, pass, session, shot }) => {
    const linksOf = async (track: string) =>
      (await session.readStored<StoredTrack[]>(SOURCES_KEY))?.find(
        ({ name }) => name === track,
      )?.sheetMusic ?? [];
    const waitForLink = (track: string) =>
      waitUntil(
        async () =>
          (await linksOf(track)).some(
            ({ location }) => location.url === KYRIE_URL,
          ),
        `${track} did not get the score`,
      );

    await waitForTrack(page, 'Alto Part');
    await page.getByLabel('Show Sheet music library view').click();
    await page.getByLabel('Kyrie options').first().click();
    await page.getByText('Add to tracks', { exact: true }).last().click();
    await page.getByRole('checkbox', { name: 'Soprano Part' }).click();
    await page.getByRole('checkbox', { name: 'Alto Part' }).click();
    await shot('1-two-tracks');
    await page.getByRole('button', { name: 'Add to 2 tracks' }).click();
    await waitForLink('Soprano Part');
    await waitForLink('Alto Part');
    await page.getByText('Kyrie was added to 2 tracks.').waitFor({
      timeout: WAIT_MS,
    });
    await shot('2-added');

    const [soprano] = await linksOf('Soprano Part');
    const [alto] = await linksOf('Alto Part');

    assert.equal(soprano?.label, 'Kyrie');
    assert.notEqual(soprano?.id, alto?.id, 'two tracks share one link');
    assert.deepEqual(await linksOf('Bass Part'), []);
    assert.equal(
      (await session.readStored<unknown[]>(SHEET_MUSIC_KEY))?.length,
      1,
      'the library’s own score changed',
    );
    pass('A library score is added to two tracks, each with its own link');

    await page.getByLabel('Kyrie options').first().click();
    await page.getByText('Add to tracks', { exact: true }).last().click();
    await page
      .getByRole('checkbox', { name: 'Alto Part, Already has it' })
      .waitFor({ timeout: WAIT_MS });
    await shot('3-already-has-it');
    await page.getByRole('button', { name: 'Cancel' }).last().click();
    pass('A track that has the file is shown and can’t be chosen');

    await openTab(page, 'Library');
    await page.getByLabel('Show Tracks library view').click();
    await openTrackMenu(page, 'Bass Part');
    await page.getByText('Sheet music', { exact: true }).last().click();
    await page.getByText('Add sheet music', { exact: true }).last().click();
    await page.getByText('From your library', { exact: true }).click();
    await page.getByRole('button', { name: /^Kyrie, / }).waitFor({
      timeout: WAIT_MS,
    });
    await shot('4-from-your-library');
    await page.getByRole('button', { name: /^Kyrie, / }).click();
    await waitForLink('Bass Part');
    await page.getByText('View', { exact: true }).first().click();
    await page.locator('canvas').first().waitFor({ timeout: WAIT_MS });
    await shot('5-opened-from-the-track');
    pass('A track takes a score from the library, and it opens there');
  },
  webFiles: {
    [KYRIE_URL]: {
      body: readFileSync(SCORE_FIXTURE),
      contentType: 'application/pdf',
    },
  },
});
