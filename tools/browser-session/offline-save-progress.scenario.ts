import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { createMockMediaGate } from './mock-media-gate';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Keeping many files offline shows its progress and can be stopped: the
// progress view counts files and bytes, names the file still downloading and
// the failures so far; Stop ends the save and says what was kept; keeping the
// same files again skips the kept ones. The mock Drive holds one file's
// download and fails another's, so the moments to check stay on screen.
const WAIT_MS = 10_000;
const TONE_SECONDS = 10;
const NOT_FOUND_STATUS = 404;

const names = ['Alto', 'Bass', 'Soprano', 'Tenor', 'Baritone', 'Mezzo'];
const sources = names.map((name) =>
  buildMockSource(`${name} Part`, { durationMs: TONE_SECONDS * 1000 }),
);
const [held, missing] = sources;
const media = buildToneMedia({ seconds: TONE_SECONDS });
const gate = createMockMediaGate();

gate.hold(held.driveFileId);
gate.failNext(missing.driveFileId, NOT_FOUND_STATUS);

void runScenario({
  // Kept files are Blobs in IndexedDB, which Playwright's WebKit cannot store
  // (see `drive-offline-and-session`).
  requires: ['chromium', 'firefox'],
  drive: {
    media: Object.fromEntries(
      sources.map((source) => [source.driveFileId, media]),
    ),
    mediaGate: gate,
    state: 'authorized',
  },
  library: { playlists: [], sources },
  steps: async ({ page, pass, shot }) => {
    const requestsFor = (fileId: string) =>
      gate.requests.filter((request) => request.fileId === fileId).length;
    const keepAllOffline = async (toKeep: number) => {
      await page.getByLabel('Select', { exact: true }).click();
      await page.getByLabel('Select all').click();
      await page.getByText(`${sources.length} selected`).waitFor({
        timeout: WAIT_MS,
      });
      const onBar = page
        .getByLabel('Keep offline', { exact: true })
        .filter({ visible: true });

      // With many actions on the bar, Keep offline moves under More actions.
      if ((await onBar.count()) > 0) {
        await onBar.first().click();
      } else {
        await page.getByLabel('More actions').click();
        await page.getByText('Keep offline', { exact: true }).last().click();
      }

      await page
        .getByText(`Keep ${toKeep} files offline?`)
        .waitFor({ timeout: WAIT_MS });
      await page.getByRole('button', { name: 'Keep offline' }).last().click();
    };

    await waitForTrack(page, 'Alto Part');
    await keepAllOffline(sources.length);

    // Everything but the held file settles; the view says so and stays open.
    await page
      .getByText('Keeping files offline', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await page.getByText('Now: Alto Part').waitFor({ timeout: WAIT_MS });
    await page.getByText('1 failed', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await page.getByText(/^5 of 6 files · /).waitFor({ timeout: WAIT_MS });

    const bar = page.getByRole('progressbar', {
      name: 'Offline save progress',
    });
    const percent = Number(await bar.getAttribute('aria-valuenow'));

    if (!(percent > 0 && percent < 100)) {
      throw new Error(`the progress bar read ${percent} percent`);
    }

    await shot('1-progress');
    pass(
      'The save shows files and bytes done, the file downloading and the failures',
    );

    // Stop ends the save; the held file is not kept, the others stay kept.
    await page.getByRole('button', { name: 'Stop' }).click();
    await page.getByText('Save stopped', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await page
      .getByText(/4 of 6 files kept offline\. Stopped\./)
      .waitFor({ timeout: WAIT_MS });
    await page
      .getByText(/Bass Part \(not found in Google Drive\)/)
      .waitFor({ timeout: WAIT_MS });
    gate.release(held.driveFileId);
    await shot('2-stopped');
    pass('Stop ends the save and says what was kept and what failed');

    // Keeping them again offers and downloads only the two that were not kept.
    const before = sources.map((source) => requestsFor(source.driveFileId));

    await keepAllOffline(2);
    await page.getByText('Kept offline', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await page
      .getByText('2 files kept offline.', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => requestsFor(held.driveFileId) > before[0],
      'the file that was stopped was not downloaded again',
    );

    const fetchedAgain = sources.filter(
      (source, index) => requestsFor(source.driveFileId) > before[index],
    );

    if (fetchedAgain.length !== 2) {
      throw new Error(
        `keeping again downloaded ${fetchedAgain.map(({ name }) => name).join(', ')}`,
      );
    }

    await shot('3-kept');
    pass('Keeping the files again downloads only the ones not yet kept');
  },
});
