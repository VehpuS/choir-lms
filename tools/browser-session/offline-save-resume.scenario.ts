import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { createMockMediaGate } from './mock-media-gate';
import { buildToneMedia } from './mock-media';
import { waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

// background-offline-saves stage 3: a save left unfinished by a reload picks
// up where it was without downloading kept files again; a paused save stays
// paused across a reload; the offline files view shows the unfinished save
// with Resume; Clear all stops and forgets it. The mock Drive holds downloads
// so the save stays unfinished until the scenario lets them through.
const WAIT_MS = 10_000;
// A reload frees the save at once; should the page not say goodbye, another
// launch takes it over once it has been quiet for 15 s.
const RESUME_WAIT_MS = 25_000;
const TONE_SECONDS = 10;

const sources = ['Alto', 'Bass', 'Soprano'].map((name) =>
  buildMockSource(`${name} Part`, { durationMs: TONE_SECONDS * 1000 }),
);
const [alto, bass, soprano] = sources;
const media = buildToneMedia({ seconds: TONE_SECONDS });
const gate = createMockMediaGate();

gate.hold(bass.driveFileId);
gate.hold(soprano.driveFileId);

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
    const strip = page.getByLabel('Show offline save progress');
    const keepAllOffline = async () => {
      await page.getByLabel('Select', { exact: true }).click();
      await page.getByLabel('Select all').click();
      await page.getByText(`${sources.length} selected`).waitFor({
        timeout: WAIT_MS,
      });
      const onBar = page
        .getByLabel('Keep offline', { exact: true })
        .filter({ visible: true });

      if ((await onBar.count()) > 0) {
        await onBar.first().click();
      } else {
        await page.getByLabel('More actions').click();
        await page.getByText('Keep offline', { exact: true }).last().click();
      }

      await page.getByText('Keep 3 files offline?').waitFor({
        timeout: WAIT_MS,
      });
      await page.getByRole('button', { name: 'Keep offline' }).last().click();
    };
    const openOfflineFiles = async () => {
      await page
        .getByLabel('Open Drive session menu')
        .filter({ visible: true })
        .click();
      await page.getByText('Offline files', { exact: true }).click();
    };
    const clearAll = async () => {
      await page.getByText('Clear all', { exact: true }).click();
      await page
        .getByText('Clear all offline files?')
        .waitFor({ timeout: WAIT_MS });
      await page.getByRole('button', { name: 'Clear all' }).last().click();
    };

    await waitForTrack(page, 'Alto Part');
    await keepAllOffline();
    await page.getByText(/^1 of 3 files/).waitFor({ timeout: WAIT_MS });
    await page.getByRole('button', { name: 'Hide' }).click();

    // A reload part way: the save picks up by itself, and the kept file is
    // not downloaded again.
    await page.reload();
    await waitForTrack(page, 'Alto Part');
    await page
      .getByText('Resumed saving offline · 1 of 3', { exact: true })
      .waitFor({ timeout: RESUME_WAIT_MS });
    await shot('1-resumed');

    if (requestsFor(alto.driveFileId) !== 1) {
      throw new Error(
        `the kept file was downloaded ${requestsFor(alto.driveFileId)} times`,
      );
    }

    pass('After a reload the save goes on without downloading kept files');

    // Pause, reload: still paused.
    await strip.click();
    await page.getByRole('button', { name: 'Pause', exact: true }).click();
    await page
      .getByText('Paused. Kept files stay kept; “Resume” goes on from here.')
      .waitFor({ timeout: WAIT_MS });
    await page.reload();
    await waitForTrack(page, 'Alto Part');
    await page
      .getByText('Paused · 1 of 3', { exact: true })
      .waitFor({ timeout: RESUME_WAIT_MS });
    pass('A paused save stays paused after a reload');

    // The offline files view shows it, with Resume.
    await openOfflineFiles();
    await page
      .getByText('Unfinished save', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('2-offline-files');
    gate.release(bass.driveFileId);
    gate.release(soprano.driveFileId);
    await page.getByRole('button', { name: 'Resume', exact: true }).click();
    await page
      .getByText('Unfinished save', { exact: true })
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await page.getByLabel('Close offline files').click();
    await page
      .getByText('3 files kept offline.', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await page.getByRole('button', { name: 'Close' }).last().click();
    pass('Resume in the offline files view finishes the save');

    // Clear all stops an unfinished save and forgets it.
    await openOfflineFiles();
    await clearAll();
    await page.getByLabel('Close offline files').click();
    gate.hold(alto.driveFileId);
    await keepAllOffline();
    await page.getByText(/^2 of 3 files/).waitFor({ timeout: WAIT_MS });
    await page.getByRole('button', { name: 'Hide' }).click();
    await openOfflineFiles();
    await page
      .getByText('Unfinished save', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await clearAll();
    await page
      .getByText('Unfinished save', { exact: true })
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    await page.getByLabel('Close offline files').click();
    await strip.waitFor({ state: 'detached', timeout: WAIT_MS });
    await page.reload();
    await waitForTrack(page, 'Alto Part');
    await page.waitForTimeout(1_000);

    if ((await strip.count()) > 0) {
      throw new Error('a cleared save came back after a reload');
    }

    gate.release(alto.driveFileId);
    pass('Clear all stops the unfinished save and it does not come back');
  },
});
