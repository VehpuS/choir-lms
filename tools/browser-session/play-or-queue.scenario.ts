import type { Page } from 'playwright';

import {
  buildMockSource,
  buildMockTrackCopy,
} from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { buildToneMedia } from './mock-media';
import {
  expectToast,
  openTab,
  openTrackMenu,
  waitForTrack,
} from './page-helpers';
import { runScenario } from './scenario-runner';

// `Play next` and `Add to queue` follow the playback state
// (play-or-queue-by-playback-state). With nothing playing a track's menu
// leaves them out (the row has its own play button) and the bulk bar offers
// only `Play`, which starts the selection as a queue. Once something plays
// `Play` stays on the bar and the two queue actions are in its overflow. A Recents row's menu, with nothing
// playing again after a reload, leaves them out too.
const WAIT_MS = 5000;
const PLAYING_MS = 10_000;
const TONE_SECONDS = 30;

const alto = buildMockSource('Alto Part');
const soprano = buildMockSource('Soprano Part');
const tenor = buildMockSource('Tenor Part');
const tone = buildToneMedia({ seconds: TONE_SECONDS });

/** Fails when any of these texts is on screen. */
const expectNotShown = async (page: Page, labels: string[]) => {
  for (const label of labels) {
    const shown = await page
      .getByText(label, { exact: true })
      .filter({ visible: true })
      .count();

    if (shown > 0) {
      throw new Error(`"${label}" is shown`);
    }
  }
};

const visibleButton = (page: Page, label: string) =>
  page.getByText(label, { exact: true }).filter({ visible: true }).first();

void runScenario({
  drive: {
    media: {
      [alto.driveFileId]: tone,
      [soprano.driveFileId]: tone,
      [tenor.driveFileId]: tone,
    },
    state: 'authorized',
  },
  library: {
    fileLinks: [
      buildMockTrackCopy(alto),
      buildMockTrackCopy(soprano),
      buildMockTrackCopy(tenor),
    ],
    playlists: [],
    sources: [alto, soprano, tenor],
  },
  steps: async ({ page, pass, shot }) => {
    await waitForTrack(page, 'Alto Part');

    // A track's menu with nothing playing: no queue actions.
    await openTrackMenu(page, 'Alto Part');
    await visibleButton(page, 'Make loop').waitFor({ timeout: WAIT_MS });
    await expectNotShown(page, ['Play next', 'Add to queue']);
    await shot('1-track-menu-idle');
    await page.keyboard.press('Escape');
    await page
      .getByText('Make loop', { exact: true })
      .filter({ visible: true })
      .waitFor({ state: 'detached', timeout: WAIT_MS });
    pass(
      'With nothing playing, a track menu leaves out Play next and Add to queue',
    );

    // The bulk bar offers Play, which starts the selection as a queue.
    await page.getByLabel('Select', { exact: true }).click();
    await page.getByText('Alto Part', { exact: true }).first().click();
    await page.getByText('Soprano Part', { exact: true }).first().click();
    await page.getByText('2 selected').waitFor({ timeout: WAIT_MS });
    await visibleButton(page, 'Play').waitFor({ timeout: WAIT_MS });
    await expectNotShown(page, ['Play next', 'Add to queue']);
    await shot('2-bulk-bar-idle');
    pass('With nothing playing, the bulk bar offers Play and no queue actions');

    await visibleButton(page, 'Play').click();
    await expectToast(page, '2 items playing in order.');
    await page
      .getByLabel(/^Now playing: Alto Part/)
      .first()
      .waitFor({ timeout: PLAYING_MS });
    await shot('3-bulk-play-started');
    pass('Play starts the selection, first item first');

    // While something plays, Play stays on the bar and the queue actions are
    // first in the overflow.
    await page.getByLabel('Select', { exact: true }).click();
    await page.getByText('Tenor Part', { exact: true }).first().click();
    await page.getByText('1 selected').waitFor({ timeout: WAIT_MS });
    await visibleButton(page, 'Play').waitFor({ timeout: WAIT_MS });
    await expectNotShown(page, ['Play next', 'Add to queue']);
    await shot('4-bulk-bar-playing');
    await page
      .getByLabel('More actions', { exact: true })
      .filter({ visible: true })
      .first()
      .click();
    await visibleButton(page, 'Play next').waitFor({ timeout: WAIT_MS });
    await visibleButton(page, 'Add to queue').click();
    await expectToast(page, '1 item added to the end of the queue.');
    pass(
      'While something plays, Play stays on the bar and Play next and Add to queue are in the overflow',
    );

    // A track's menu while playing has them again.
    await openTrackMenu(page, 'Tenor Part');
    await visibleButton(page, 'Play next').waitFor({ timeout: WAIT_MS });
    await visibleButton(page, 'Add to queue').waitFor({ timeout: WAIT_MS });
    await page.keyboard.press('Escape');
    pass(
      'While something plays, a track menu offers Play next and Add to queue',
    );

    // Recents after a reload, with nothing playing: no queue actions.
    await page.reload();
    await waitForTrack(page, 'Alto Part');
    await openTab(page, 'Recents');
    const recentMenu = page
      .getByLabel('More actions for Alto Part')
      .filter({ visible: true })
      .first();

    await recentMenu.waitFor({ timeout: WAIT_MS });
    await recentMenu.click();
    await visibleButton(page, 'View in library').waitFor({ timeout: WAIT_MS });
    await expectNotShown(page, ['Play next', 'Add to queue']);
    await shot('5-recents-menu-idle');
    pass(
      'With nothing playing, a Recents row menu leaves out the queue actions',
    );
  },
});
