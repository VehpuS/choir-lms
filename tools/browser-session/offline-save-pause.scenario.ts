import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { waitForTrack } from './page-helpers';
import { runScenario } from './scenario-runner';

// background-offline-saves stage 2: a save started without a connection
// waits instead of failing every file, says so, and goes on by itself once
// the browser is back online.
const WAIT_MS = 10_000;
// The save also looks again every 30 s, should the `online` event be missed.
const RESUME_WAIT_MS = 40_000;
const TONE_SECONDS = 10;
// Playwright still answers routed requests while the context is offline, so
// the Drive downloads are cut by hand for as long as the connection is off.
const DRIVE_MEDIA_PATTERN =
  /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\/[^/?]+\?.*alt=media/;

const sources = ['Alto', 'Bass', 'Soprano'].map((name) =>
  buildMockSource(`${name} Part`, { durationMs: TONE_SECONDS * 1000 }),
);
const media = buildToneMedia({ seconds: TONE_SECONDS });

void runScenario({
  // Kept files are Blobs in IndexedDB, which Playwright's WebKit cannot store
  // (see `drive-offline-and-session`).
  requires: ['chromium', 'firefox'],
  drive: {
    media: Object.fromEntries(
      sources.map((source) => [source.driveFileId, media]),
    ),
    state: 'authorized',
  },
  library: { playlists: [], sources },
  steps: async ({ page, pass, shot }) => {
    await waitForTrack(page, 'Alto Part');
    let isConnected = false;

    await page.route(DRIVE_MEDIA_PATTERN, (route) =>
      isConnected ? route.fallback() : route.abort('internetdisconnected'),
    );
    await page.context().setOffline(true);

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

    await page.getByText('Keep 3 files offline?').waitFor({ timeout: WAIT_MS });
    await page.getByRole('button', { name: 'Keep offline' }).last().click();

    await page
      .getByText("Paused: no connection. It goes on when you're back online.")
      .waitFor({ timeout: WAIT_MS });
    await page.getByText(/^0 of 3 files/).waitFor({ timeout: WAIT_MS });
    await shot('1-paused');
    pass('Without a connection the save pauses and says why, failing nothing');

    isConnected = true;
    await page.context().setOffline(false);
    await page.getByText('Kept offline', { exact: true }).waitFor({
      timeout: RESUME_WAIT_MS,
    });
    await page
      .getByText('3 files kept offline.', { exact: true })
      .waitFor({ timeout: WAIT_MS });
    await shot('2-resumed');
    pass('Back online, the save goes on by itself and keeps every file');
  },
});
