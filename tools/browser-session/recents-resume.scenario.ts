import type { Page } from 'playwright';

import { withMockPlaylistItems } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-entities';
import {
  buildMockPlaylist,
  buildMockSource,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import { openTab, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Resuming a playlist from Recents: the shuffle and repeat state it was last
// played with come back, and its row stays listed while it plays. Playing
// something else ends that, so the playlist played again from the Library is
// left out of Recents like any current item.
const RECENTS_KEY = 'choirlms.recents.history';
const WAIT_MS = 5000;
const PLAYING_MS = 10_000;
const TONE_SECONDS = 20;

type StoredRecent = { kind: string; queueMode?: string; repeatMode?: string };

const alto = buildMockSource('Alto Part');
const soprano = buildMockSource('Soprano Part');
const tenor = buildMockSource('Tenor Part');
// Not in the playlist: played from the Library to end the resumed row's pin.
const bass = buildMockSource('Bass Part');
const sundaySet = withMockPlaylistItems(buildMockPlaylist('Sunday Set'), [
  { source: alto },
  { source: soprano },
  { source: tenor },
]);
const tone = buildToneMedia({ seconds: TONE_SECONDS });

/** Library stays mounted behind Recents, so pick the visible Play button. */
const pressPlaylistPlay = (page: Page) =>
  page
    .getByRole('button', { name: 'Play Sunday Set' })
    .locator('visible=true')
    .click();

/** Opens the playback sheet from the mini-player, then its queue. */
const openQueue = async (page: Page) => {
  await page.getByLabel(/^Now playing:/).click();
  await page.getByLabel('Show queue').click();
};

void runScenario({
  drive: {
    media: {
      [alto.driveFileId]: tone,
      [soprano.driveFileId]: tone,
      [tenor.driveFileId]: tone,
      [bass.driveFileId]: tone,
    },
    state: 'authorized',
  },
  library: {
    playlists: [sundaySet],
    sources: [alto, soprano, tenor, bass],
  },
  steps: async ({ page, pass, session, shot }) => {
    await page
      .getByText('Sunday Set', { exact: true })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Play Sunday Set').first().click();
    await page
      .getByText(/Playing · Sunday Set/)
      .first()
      .waitFor({ timeout: PLAYING_MS });

    // Shuffle it and set repeat to all (off, one, all).
    await openQueue(page);
    await page.getByText('Shuffle', { exact: true }).last().click();
    await page
      .getByText(/3 items · .* · shuffle/)
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Repeat off').last().click();
    await page.getByLabel('Repeat one').last().click();
    await page.getByLabel('Repeat all').last().waitFor({ timeout: WAIT_MS });

    // The entry saved for Recents carries the latest state.
    await waitUntil(async () => {
      const history = await session.readStored<StoredRecent[]>(RECENTS_KEY);
      const playlist = history?.find(({ kind }) => kind === 'playlist');

      return playlist?.queueMode === 'shuffle' && playlist.repeatMode === 'all';
    }, 'the Recents entry did not store shuffle and repeat all');
    pass('The playlist entry stores the latest shuffle and repeat state');

    // After a reopen, resuming it from Recents restores both.
    await page.reload();
    await openTab(page, 'Recents');
    await page
      .getByLabel('More actions for Sunday Set')
      .waitFor({ timeout: WAIT_MS });
    await pressPlaylistPlay(page);
    await page
      .getByText(/Playing · Sunday Set/)
      .first()
      .waitFor({ timeout: PLAYING_MS });
    await openQueue(page);
    await page
      .getByText(/3 items · .* · shuffle/)
      .waitFor({ timeout: WAIT_MS });
    await page.getByLabel('Repeat all').last().waitFor({ timeout: WAIT_MS });
    await shot('1-resumed-with-modes');
    pass('Resuming from Recents restores shuffle and repeat all');
    await page.getByLabel('Dismiss queue').click();

    // The row stays listed while it plays.
    await page
      .getByLabel('More actions for Sunday Set')
      .waitFor({ timeout: WAIT_MS });
    pass('The resumed playlist stays listed in Recents while it plays');

    // Playing something else ends that pin: the playlist, played again from the
    // Library rather than from Recents, is current and is not listed.
    await openTab(page, 'Library');
    await page
      .getByLabel('Play Bass Part')
      .locator('visible=true')
      .first()
      .click();
    await page
      .getByLabel(/^Now playing: Bass Part\./)
      .waitFor({ timeout: PLAYING_MS });
    await pressPlaylistPlay(page);
    await page
      .getByText(/Playing · Sunday Set/)
      .first()
      .waitFor({ timeout: PLAYING_MS });
    await openTab(page, 'Recents');
    await page
      .getByLabel('More actions for Sunday Set')
      .waitFor({ state: 'detached', timeout: WAIT_MS })
      .catch(() => {
        throw new Error(
          'Sunday Set is still listed in Recents after something else played',
        );
      });
    await shot('2-pin-ended-after-other-playback');
    pass(
      'Once something else plays, the resumed playlist follows the usual rule',
    );
  },
});
