import {
  buildMockComposite,
  buildMockLyrics,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// A composite's lyrics (composite-tracks 12.21, follow-up F.6): two stems have
// lyrics, so the stem chips show in the playback Lyrics section, in reading
// mode and in the peek sheet from the mini-player, and a pick there is saved
// on the composite. Also `Show original track` from a stem's options clears a
// Library search that would hide the track (follow-up F.3).
const OWNER = 'local-device-user';
const COMPOSITES_KEY = `choirlms:practice:composites:${OWNER}`;
const WAIT_MS = 5000;
const TONE_SECONDS = 30;
const SOPRANO_LYRICS = 'Kyrie eleison';
const ALTO_LYRICS = 'Christe eleison';

type StoredComposite = { lyricsStemId?: string; name: string };

const soprano = buildMockSource('Soprano Part', {
  durationMs: TONE_SECONDS * 1000,
  lyrics: buildMockLyrics(SOPRANO_LYRICS),
});
const alto = buildMockSource('Alto Part', {
  durationMs: TONE_SECONDS * 1000,
  lyrics: buildMockLyrics(ALTO_LYRICS),
});
const tenor = buildMockSource('Tenor Part', {
  durationMs: TONE_SECONDS * 1000,
});
const kyrie = buildMockComposite('Kyrie mix', [
  { source: soprano },
  { source: alto },
  { source: tenor },
]);
const altoStemId = kyrie.stems[1]?.id;
const tone = buildToneMedia({ seconds: TONE_SECONDS });

void runScenario({
  // Plays a composite, which needs a Blob in IndexedDB (see `composites`).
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
    composites: [kyrie],
    playlists: [],
    sources: [soprano, alto, tenor],
  },
  steps: async ({ page, pass, session, shot }) => {
    const visibleText = (text: string) =>
      page.getByText(text, { exact: true }).filter({ visible: true }).first();
    const pickedStem = async () =>
      (
        (await session.readStored<StoredComposite[]>(COMPOSITES_KEY)) ?? []
      ).find(({ name }) => name === 'Kyrie mix')?.lyricsStemId;

    await page.getByLabel('Soprano Part options').first().waitFor();

    // Play the composite and open the playback sheet.
    await page.getByText('Composites', { exact: true }).first().click();
    await page.getByText('Kyrie mix', { exact: true }).first().click();
    await page.getByText(/^Playing · /).waitFor({ timeout: WAIT_MS });
    await page.getByLabel(/^Now playing:/).click();

    // The playback Lyrics section: chips for the two stems with lyrics, and
    // the first one's text.
    await page
      .getByLabel('Show lyrics of Soprano Part')
      .first()
      .waitFor({ timeout: WAIT_MS });
    await page
      .getByLabel('Show lyrics of Alto Part')
      .first()
      .waitFor({ timeout: WAIT_MS });
    await visibleText('Tenor Part has none').waitFor({ timeout: WAIT_MS });
    await visibleText(SOPRANO_LYRICS).waitFor({ timeout: WAIT_MS });
    await shot('1-section-chips');
    pass('The playback Lyrics section offers a chip per stem with lyrics');

    // Reading mode has the chips too, and a pick there is saved.
    await page
      .getByRole('button', { name: 'View', exact: true })
      .first()
      .click();
    await page.getByLabel('Close lyrics').waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Show lyrics of Alto Part').last().click();
    await visibleText(ALTO_LYRICS).waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await pickedStem()) === altoStemId,
      'the stem picked in reading mode was not saved',
    );
    await shot('2-reading-mode-chips');
    pass('Reading mode switches stems with its chips and saves the pick');

    await page.getByLabel('Close lyrics').click();
    await page.getByLabel('Dismiss playback').click();

    // The peek sheet from the mini-player has the chips too.
    await page.getByLabel('Show lyrics', { exact: true }).click();
    await page.getByLabel('Show lyrics of Soprano Part').last().click();
    await visibleText(SOPRANO_LYRICS).waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await pickedStem()) === kyrie.stems[0]?.id,
      'the stem picked in the peek sheet was not saved',
    );
    await shot('3-peek-chips');
    pass('The lyrics peek sheet switches stems with its chips');

    await page.keyboard.press('Escape');

    // A search in Tracks that leaves Soprano Part out; Show original track
    // from the stem's options clears it to show the track.
    await page.getByText('Tracks', { exact: true }).first().click();
    await page.getByLabel('Search saved library').click();
    await page.getByRole('textbox').first().fill('tenor');
    await page
      .getByLabel('Alto Part options')
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await page.getByLabel(/^Now playing:/).click();
    // With the search on, the only Soprano Part options is the Mix row's.
    await page.getByLabel('Soprano Part options').first().click();
    await page.getByText('Show original track', { exact: true }).click();
    // TEMP diagnostic for CI: print what the page shows if the row is missing.
    try {
      await page
        .getByLabel('Soprano Part options')
        .filter({ visible: true })
        .first()
        .waitFor({ timeout: WAIT_MS });
    } catch (error) {
      const text = await page.locator('body').innerText();
      const inputs = await page
        .getByRole('textbox')
        .evaluateAll((nodes) =>
          nodes.map((node) => (node as HTMLInputElement).value),
        );
      console.log(
        `DIAG body: ${text.replace(/\s+/g, ' ').slice(0, 3000)} | inputs: ${JSON.stringify(inputs)}`,
      );
      throw error;
    }
    await page
      .getByLabel('Alto Part options')
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await shot('4-revealed');
    pass('Show original track clears the Library search and shows the track');
  },
});
