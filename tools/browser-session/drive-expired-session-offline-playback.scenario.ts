import assert from 'node:assert/strict';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { readMediaState } from './media-probe';
import { buildToneMedia } from './mock-media';
import { openTrackMenu, waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// A track kept offline still plays after the Google session has expired: the
// app must not ask to reconnect, and must not call Drive. The session is
// expired the way a returning visitor finds it, by storing an expired sign-in
// and reloading (the kept copy lives in IndexedDB and survives the reload).
const WAIT_MS = 5000;
const TONE_SECONDS = 10;
const AUTH_KEY = 'choirlms.google-drive.authorization';

const alto = buildMockSource('Alto Part', {
  durationMs: TONE_SECONDS * 1000,
});
// Not kept: with the session expired it has nothing to play from (the control).
const tenor = buildMockSource('Tenor Part', {
  durationMs: TONE_SECONDS * 1000,
});
const media = buildToneMedia({ seconds: TONE_SECONDS });

void runScenario({
  // Needs a Blob in IndexedDB; see `drive-offline-and-session`.
  requires: ['chromium', 'firefox'],
  drive: {
    media: { [alto.driveFileId]: media, [tenor.driveFileId]: media },
    state: 'authorized',
  },
  library: { playlists: [], sources: [alto, tenor] },
  mediaProbe: true,
  steps: async ({ page, pass, session, shot }) => {
    const mediaRequests = () =>
      session.drive.apiRequests.filter((request) =>
        request.includes(`/files/${alto.driveFileId}`),
      ).length;

    await waitForTrack(page, 'Alto Part');
    await openTrackMenu(page, 'Alto Part');
    await page.getByText('Keep offline', { exact: true }).click();
    await page.getByLabel('Kept offline').first().waitFor({ timeout: WAIT_MS });

    // Expire the session. Added after the session's own init script, so it
    // runs later on every load and wins.
    await page.addInitScript(
      ([key]) => {
        window.localStorage.setItem(
          key,
          JSON.stringify({
            expiresAt: new Date(Date.now() - 1).toISOString(),
            status: 'expired',
          }),
        );
      },
      [AUTH_KEY],
    );
    await page.reload();
    await waitForTrack(page, 'Alto Part');
    await page
      .getByText('Drive disconnected', { exact: true })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await shot('1-expired-session');
    pass('The session is expired and the library says Drive is disconnected');

    // The kept track stays playable and does not ask to reconnect.
    const signInsBefore = session.drive.signInRequests.length;
    const requestsBefore = mediaRequests();

    await page.getByLabel('Play Alto Part').first().click();
    await waitUntil(async () => {
      const state = await readMediaState(page);

      return state !== null && !state.paused && state.currentTime > 0;
    }, 'the kept track did not play with the session expired');
    assert.equal(session.drive.signInRequests.length, signInsBefore);
    assert.equal(mediaRequests(), requestsBefore, 'Drive was called');
    await shot('2-kept-track-playing');
    pass(
      'A kept track plays with the session expired, without Drive or sign-in',
    );

    // The control: a track that was not kept still needs Drive.
    await page.getByLabel('Reconnect').first().waitFor({ timeout: WAIT_MS });
    pass('A track that was not kept still offers Reconnect');
  },
});
