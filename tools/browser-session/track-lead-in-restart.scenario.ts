import type { DriveAudioSource, ItemIntro } from '@org/audio-library-models';
import type { Page } from 'playwright';

import { buildMockSource } from '../../packages/mobile-rehearsal-player/src/test-support/mock-library/mock-library-fixtures';
import { readMediaState } from './media-probe';
import { buildToneMedia } from './mock-media';
import { waitForTrack, waitUntil } from './page-helpers';
import { runScenario } from './scenario-runner';

// Restart on the playback view (track-lead-in 7.1): holding the pill between
// the timeline times for half a second starts the item again with its intro;
// a quick tap only shows a hint; and while paused, Restart goes back to the
// start point and the next Play counts in again. What the player does is
// read off its media element and the count card.
const WAIT_MS = 5000;
const COUNT_APPEAR_MS = 10_000;
const TONE_SECONDS = 30;
const TRIM_S = 3;
const PLAYED_PAST_S = TRIM_S + 3;
// Longer than the half-second hold, with room for a busy machine.
const HOLD_MS = 800;
const START_TOLERANCE_S = 0.6;

const intro: ItemIntro = {
  leadIn: {
    accentDownbeat: true,
    kind: 'count',
    length: 1,
    showVisualCount: true,
    unit: 'bars',
  },
  tempo: { beatUnit: 4, beatsPerBar: 4, bpm: 120, source: 'manual' },
  trimStartMs: TRIM_S * 1000,
};

const alto: DriveAudioSource = {
  ...buildMockSource('Alto Part', { durationMs: TONE_SECONDS * 1000 }),
  intro,
};

const visible = (page: Page, label: string | RegExp) =>
  page.getByLabel(label).filter({ visible: true }).first();

const countCard = (page: Page) => visible(page, /^Intro, /);
const restart = (page: Page) => visible(page, 'Restart from the beginning');

const position = async (page: Page) =>
  (await readMediaState(page))?.currentTime ?? NaN;

const playingPast = (page: Page, seconds: number, what: string) =>
  waitUntil(
    async () => {
      const state = await readMediaState(page);
      return state !== null && !state.paused && state.currentTime > seconds;
    },
    what,
    COUNT_APPEAR_MS + WAIT_MS,
  );

// Escape closes the playback view; a first press can land on a panel that
// is still closing, so press until the view is gone.
const closePlaybackView = async (page: Page) => {
  const tools = page.getByLabel('Playback practice tools');

  for (let press = 0; press < 3 && (await tools.count()) > 0; press += 1) {
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
  }

  await tools.waitFor({ state: 'detached', timeout: WAIT_MS });
};

// The playback view's Back 15 seconds button, which only that view shows.
const transportTop = async (page: Page) => {
  const box = await visible(page, 'Back 15 seconds').boundingBox();

  if (box === null) {
    throw new Error('the transport is not on screen');
  }

  return box.y;
};

const holdRestart = async (page: Page, ms: number) => {
  const box = await (await restart(page)).boundingBox();

  if (box === null) {
    throw new Error('Restart is not on screen');
  }

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
};

void runScenario({
  drive: {
    media: { [alto.driveFileId]: buildToneMedia({ seconds: TONE_SECONDS }) },
    state: 'authorized',
  },
  library: { playlists: [], sources: [alto] },
  mediaProbe: true,
  steps: async ({ page, pass }) => {
    await waitForTrack(page, 'Alto Part');
    await page.getByLabel('Play Alto Part').first().click();
    await countCard(page).waitFor({ timeout: COUNT_APPEAR_MS });
    await playingPast(page, PLAYED_PAST_S, 'Alto Part did not play on');
    await page.getByLabel(/^Now playing:/).click();
    await restart(page).waitFor({ timeout: WAIT_MS });

    const selection = await restart(page).evaluate((element) => {
      const style = getComputedStyle(element);
      const label = element.lastElementChild;

      return {
        callout: style.getPropertyValue('-webkit-touch-callout'),
        label: label ? getComputedStyle(label).userSelect : 'none',
        pill: style.userSelect || style.getPropertyValue('-webkit-user-select'),
      };
    });

    if (selection.pill !== 'none' || selection.label !== 'none') {
      throw new Error(
        `holding Restart can select text: ${JSON.stringify(selection)}`,
      );
    }

    pass('Holding Restart cannot select its label or the times beside it');

    await restart(page).click();
    await page
      .getByText('Hold to restart', { exact: true })
      .filter({ visible: true })
      .first()
      .waitFor({ timeout: WAIT_MS });
    await page.waitForTimeout(1000);

    if (
      (await countCard(page).count()) > 0 ||
      (await position(page)) < PLAYED_PAST_S
    ) {
      throw new Error('a quick tap on Restart restarted the track');
    }

    pass('A quick tap on Restart shows "Hold to restart" and does not restart');

    const transportBefore = await transportTop(page);
    await holdRestart(page, HOLD_MS);
    await countCard(page).waitFor({ timeout: COUNT_APPEAR_MS });
    const cardSelect = await page
      .getByTestId('lead-in-count')
      .filter({ visible: true })
      .first()
      .evaluate((element) => getComputedStyle(element).userSelect === 'none');

    if (!cardSelect) {
      throw new Error('the intro count can be selected under a held finger');
    }

    const transportDuringCount = await transportTop(page);

    if (Math.abs(transportDuringCount - transportBefore) > 1) {
      throw new Error(
        `the intro count moved the transport by ${(transportDuringCount - transportBefore).toFixed(0)} px`,
      );
    }

    pass('The intro count takes the Restart spot and moves nothing');
    await waitUntil(
      async () => {
        const at = await position(page);
        return at >= TRIM_S - START_TOLERANCE_S && at < TRIM_S + 2;
      },
      'Alto Part did not start again from its start point',
      COUNT_APPEAR_MS,
    );
    pass('Holding Restart plays the intro again, then the start point');

    await playingPast(
      page,
      PLAYED_PAST_S,
      'Alto Part did not play on after Restart',
    );
    // The playback view covers the mini-player's Pause, so pause from the
    // mini-player with the view closed, then open the view again.
    await closePlaybackView(page);
    await visible(page, 'Pause Alto Part').click();
    await waitUntil(
      async () => (await readMediaState(page))?.paused === true,
      'Pause did not pause the player',
    );
    await page.getByLabel(/^Now playing:/).click();
    await restart(page).waitFor({ timeout: WAIT_MS });
    await holdRestart(page, HOLD_MS);
    await waitUntil(
      async () => Math.abs((await position(page)) - TRIM_S) < START_TOLERANCE_S,
      'a paused Restart did not go back to the start point',
    );

    if ((await readMediaState(page))?.paused !== true) {
      throw new Error('a paused Restart started playing');
    }

    await closePlaybackView(page);
    await visible(page, /^(Play|Resume) Alto Part$/).click();
    await countCard(page).waitFor({ timeout: COUNT_APPEAR_MS });
    await playingPast(page, TRIM_S, 'Alto Part did not play after its intro');
    pass('A paused Restart waits at the start point, and Play counts in again');
  },
});
