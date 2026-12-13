import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { createMockMediaGate } from './mock-media-gate';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// background-offline-saves stage 2: a save runs app-wide. Hide leaves it
// running behind a strip at the foot of the screen, which reopens the view;
// keeping a file that is already in the save does not download it twice; the
// screen is held awake while the save runs and let go when it ends. The mock
// Drive holds one file's download so the save stays running.
const WAIT_MS = 10_000;
const TONE_SECONDS = 10;

const names = ['Alto', 'Bass', 'Soprano', 'Tenor'];
const sources = names.map((name) =>
  buildMockSource(`${name} Part`, { durationMs: TONE_SECONDS * 1000 }),
);
const [held] = sources;
const media = buildToneMedia({ seconds: TONE_SECONDS });
const gate = createMockMediaGate();

gate.hold(held.driveFileId);

// Plain script text: it runs in the page, where the test tooling's helpers do
// not exist. A Screen Wake Lock that records its locks.
const WAKE_LOCK_STUB = `
  (() => {
    window.__wakeLocks = [];
    const wakeLock = {
      request: async (type) => {
        const target = new EventTarget();
        const lock = { type, released: false };
        const sentinel = Object.assign(target, {
          type,
          get released() { return lock.released; },
          release: async () => { if (!lock.released) { lock.released = true; target.dispatchEvent(new Event('release')); } },
        });
        window.__wakeLocks.push(lock);
        return sentinel;
      },
    };
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, get: () => wakeLock });
  })();
`;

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
    await page.addInitScript(WAKE_LOCK_STUB);
    await page.reload();

    const requestsFor = (fileId: string) =>
      gate.requests.filter((request) => request.fileId === fileId).length;
    const heldLocks = () =>
      page.evaluate<number>(
        'window.__wakeLocks.filter((lock) => !lock.released).length',
      );
    const keepAllOffline = async (confirmTitle: string) => {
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

      await page.getByText(confirmTitle).waitFor({ timeout: WAIT_MS });
      await page.getByRole('button', { name: 'Keep offline' }).last().click();
    };
    const strip = page.getByLabel('Show offline save progress');

    await waitForTrack(page, 'Alto Part');
    await keepAllOffline('Keep 4 files offline?');
    await page.getByText('Now: Alto Part').waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await heldLocks()) === 1,
      'the running save did not hold the screen awake',
    );
    await page.getByText('Keep screen on while saving').waitFor({
      timeout: WAIT_MS,
    });
    pass('A running save holds the screen awake and offers to stop that');

    // Hide: the save goes on behind a strip that says how far it has got.
    await page.getByRole('button', { name: 'Hide' }).click();
    await strip.waitFor({ timeout: WAIT_MS });
    await page
      .getByText('Saving offline · 3 of 4', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('1-hidden');
    pass('Hide leaves the save running behind a strip with its progress');

    await strip.click();
    await page
      .getByText('Keeping files offline', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    pass('The strip opens the progress view again');

    // Keeping the file that is still downloading joins the save: no second
    // download starts.
    await page.getByRole('button', { name: 'Hide' }).click();
    await strip.waitFor({ timeout: WAIT_MS });
    await keepAllOffline('Keep 1 file offline?');
    await page
      .getByText('Keeping files offline', { exact: true })
      .waitFor({ timeout: WAIT_MS });

    if (requestsFor(held.driveFileId) !== 1) {
      throw new Error(
        `the file in the save was downloaded ${requestsFor(held.driveFileId)} times`,
      );
    }

    pass('Keeping a file already in the save does not download it again');

    gate.release(held.driveFileId);
    await page.getByText('Kept offline', { exact: true }).waitFor({
      timeout: WAIT_MS,
    });
    await page
      .getByText('4 files kept offline.', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await waitUntil(
      async () => (await heldLocks()) === 0,
      'the screen was still held awake after the save ended',
    );
    await shot('2-finished');
    pass('The end of the save is reported and the screen is let go');

    await page.getByRole('button', { name: 'Close' }).click();
    await page.getByText('4 files kept offline.', { exact: true }).waitFor({
      state: 'detached',
      timeout: WAIT_MS,
    });
    pass('Close dismisses the report');
  },
});
