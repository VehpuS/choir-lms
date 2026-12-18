import { readFileSync } from 'node:fs';
import type { Page } from 'playwright';

import { buildMockComposite } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import {
  buildMockPdfSheetMusic,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Composite tracks: the Composites list, playing one, the Mix panel (mute,
// solo, built-in and saved presets), a stem's sheet music from its options
// (stem-sheet-music-shortcut), the export sheet, and re-linking a stem whose
// track is gone from the library. Each change is checked on screen and in what
// the app saved.
const OWNER = 'local-device-user';
const COMPOSITES_KEY = `choirlms:practice:composites:${OWNER}`;
const WAIT_MS = 5000;
// Long enough to still be playing after the sheet music viewer has come and gone.
const TONE_SECONDS = 40;
const PRESET_NAME = 'Sopranos only';
const REMAINING = /^[-−]\d+:\d\d$/;
const SCORE_URL = 'https://mock-scores.test/kyrie-soprano.pdf';
const SCORE_FIXTURE =
  'packages/mobile-rehearsal-player/src/test-support/fixtures/snow-soprano-four-pages.pdf';

type StoredComposite = {
  name: string;
  presets: { name: string }[];
  stems: { name: string; trackId: string }[];
};

// The soprano's track has one score (opens straight in the viewer); the alto's
// has two (the stem's options open the track's list to choose from).
const alto = buildMockSource('Alto Part', {
  sheetMusic: [
    buildMockPdfSheetMusic('Alto score', 'https://mock-scores.test/alto.pdf'),
    buildMockPdfSheetMusic(
      'Alto vocal part',
      'https://mock-scores.test/alto-part.pdf',
    ),
  ],
});
const soprano = buildMockSource('Soprano Part', {
  sheetMusic: [buildMockPdfSheetMusic('Kyrie soprano score', SCORE_URL)],
});
const tenor = buildMockSource('Tenor Part');
const missingBass = buildMockSource('Bass Part'); // never added to the library
const kyrie = buildMockComposite('Kyrie mix', [
  { source: soprano, mine: true },
  { source: alto },
]);
const gloria = buildMockComposite('Gloria mix', [
  { source: soprano },
  { source: missingBass },
]);
const tone = buildToneMedia({ seconds: TONE_SECONDS });

/** How long is left of the playing composite, in seconds, read from the playback sheet. */
const remainingSeconds = async (page: Page) => {
  const text = await page.getByText(REMAINING).last().innerText();
  const [minutes, seconds] = text.slice(1).split(':').map(Number);

  return minutes * 60 + seconds;
};

void runScenario({
  // Needs a Blob in IndexedDB, which Playwright's WebKit (the WPE build, not
  // desktop Safari) cannot store: see `browser-capabilities`, which tells us
  // when that changes. Confirm on real Safari by hand (tasks.md follow-up F.3).
  requires: ['chromium', 'firefox'],
  drive: {
    media: {
      [alto.driveFileId]: tone,
      [soprano.driveFileId]: tone,
      [tenor.driveFileId]: tone,
    },
    state: 'authorized',
  },
  library: {
    composites: [kyrie, gloria],
    playlists: [],
    sources: [alto, soprano, tenor],
  },
  steps: async ({ page, pass, session, shot }) => {
    const saved = async (name: string) =>
      (
        (await session.readStored<StoredComposite[]>(COMPOSITES_KEY)) ?? []
      ).find((composite) => composite.name === name);

    await waitForTrack(page, 'Alto Part').catch(() => undefined);
    await page.getByText('Composites', { exact: true }).first().click();
    await page
      .getByText('Kyrie mix', { exact: true })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await page
      .getByText('Composite · 2 stems', { exact: false })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await shot('1-list');
    pass('Composites lists each composite with its stem count');

    // Play it: the playback sheet carries the Mix panel with a row per stem.
    await page.getByText('Kyrie mix', { exact: true }).first().click();
    await page.getByText(/^Playing · /).waitFor({ timeout: WAIT_MS });
    await page.getByLabel(/^Now playing:/).click();
    await page.getByLabel('Mute Soprano Part').waitFor({ timeout: WAIT_MS });
    await page
      .getByText('Your part', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('2-mix-panel');
    pass('Playing a composite opens a Mix panel: every stem, your part marked');

    // A stem's options open its track's sheet music over the playback sheet.
    await page.getByLabel('Soprano Part options').click();
    await page
      .getByLabel('View sheet music, Kyrie soprano score')
      .click({ timeout: WAIT_MS });
    await page.getByLabel('Close sheet music').waitFor({ timeout: WAIT_MS });
    await shot('2a-stem-sheet-music');
    const leftInViewer = await remainingSeconds(page).catch(() => undefined);

    await page.getByLabel('Close sheet music').click();
    await page
      .getByLabel('Close sheet music')
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await page.getByLabel('Mute Soprano Part').waitFor({ timeout: WAIT_MS });
    const leftAfterClose = await remainingSeconds(page);

    await waitUntil(
      async () => (await remainingSeconds(page)) < leftAfterClose,
      'playback stopped after the sheet music viewer closed',
    );

    if (leftInViewer !== undefined && leftAfterClose > leftInViewer) {
      throw new Error('playback started over after the sheet music viewer');
    }

    pass(
      'A stem with one score opens it from its options; closing the viewer shows the Mix panel with playback still going',
    );

    await page.getByLabel('Alto Part options').click();
    await page.getByLabel('Sheet music (2)').click({ timeout: WAIT_MS });
    await page
      .getByText('Alto vocal part', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await page.getByText('Alto score', { exact: true }).waitFor();
    await shot('2b-stem-sheet-music-list');
    await page.getByText('Done', { exact: true }).last().click();
    await page
      .getByText('Alto vocal part', { exact: true })
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await page.getByLabel('Mute Alto Part').waitFor({ timeout: WAIT_MS });
    pass(
      'A stem with several files opens its track’s sheet music list, and Done returns to the Mix panel',
    );

    // Mute and solo are toggles; a soloed stem silences the others.
    await page.getByLabel('Mute Alto Part').click();
    await page
      .locator('[aria-label="Mute Alto Part"][aria-pressed="true"]')
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Mute Alto Part').click();
    await page
      .locator('[aria-label="Mute Alto Part"][aria-pressed="false"]')
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Solo Soprano Part').click();
    await page
      .locator('[aria-label="Solo Soprano Part"][aria-pressed="true"]')
      .waitFor({ timeout: WAIT_MS });
    await shot('3-solo');
    pass('Mute and Solo toggle on and off');

    // Presets: a built-in one first.
    await page.getByLabel(/^Mix preset:/).click();
    await page
      .getByText('Mix presets', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('4-presets');
    await page.getByLabel('Without Soprano Part').click();
    await page
      .locator('[aria-label="Mute Soprano Part"][aria-pressed="true"]')
      .waitFor({ timeout: WAIT_MS });
    pass(
      'A built-in preset sets the mix (Without Soprano Part mutes your stem)',
    );

    // Save the current mix as a named preset; it is stored with the composite.
    await page.getByLabel('Mute Soprano Part').click();
    await page.getByLabel('Mute Alto Part').click();
    await page.getByLabel('Save as preset').click();
    await page.getByLabel('Preset name').fill(PRESET_NAME);
    await page.getByText('Save', { exact: true }).last().click();
    await waitUntil(
      async () =>
        (await saved('Kyrie mix'))?.presets.some(
          ({ name }) => name === PRESET_NAME,
        ) === true,
      'the preset was not saved with the composite',
    );
    await page
      .getByLabel(`Mix preset: ${PRESET_NAME}`)
      .waitFor({ timeout: WAIT_MS });
    pass(
      'Save as preset stores the named mix with the composite and selects it',
    );

    // Export opens its sheet.
    await page.getByLabel('Export…').click();
    await page
      .getByText('Export', { exact: false })
      .last()
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('File name').waitFor({ timeout: WAIT_MS });
    await shot('5-export');
    await page.getByText('Cancel', { exact: true }).last().click();
    await page
      .getByLabel('File name')
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    pass('Export… opens the export sheet and Cancel closes it');

    // A stem whose track is gone shows as missing, and can be re-linked.
    await page.getByLabel('Dismiss playback').click();
    await page
      .getByLabel('Mute Alto Part')
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await page.getByText('Gloria mix', { exact: true }).first().click();
    await page.getByText(/1 stem missing/).waitFor({ timeout: WAIT_MS });
    await page.getByLabel(/^Now playing:/).click();
    await page
      .getByText('Stem missing', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('6-missing-stem');
    await page.getByLabel('Re-link Bass Part').click();
    await page.getByLabel('Re-link to Tenor Part').click();
    await waitUntil(
      async () =>
        (await saved('Gloria mix'))?.stems.some(
          ({ trackId }) => trackId === tenor.id,
        ) === true,
      'the stem was not re-linked to the chosen track',
    );
    await page
      .getByText('Stem missing', { exact: true })
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    pass(
      'A stem whose track is gone shows as missing and Re-link points it at another track',
    );
  },
  webFiles: {
    [SCORE_URL]: {
      body: readFileSync(SCORE_FIXTURE),
      contentType: 'application/pdf',
    },
  },
});
